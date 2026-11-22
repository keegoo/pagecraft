#!/usr/bin/env node

import fs from 'node:fs'
import net from 'node:net'
import tls from 'node:tls'
import os from 'node:os'
import path from 'node:path'

// ---------------- config ----------------
const CONFIG = {
  kindleEmail: 'email.name@kindle.com',
  smtpUser: 'email.name@gmail.com',
  // Gmail 应用专用密码：Google 账户 → 安全性 → 两步验证 → App passwords
  // 16 位，空格随意。生成后填在这里。
  smtpPass: 'xxxx xxxx xxxx xxxx',

  smtpHost: 'smtp.gmail.com',
  smtpPort: 587
}

// RFC 2047 encoded-word for non-ASCII header values (e.g. Chinese titles).
function encodeHeader(text) {
  return /^[\x20-\x7e]*$/.test(text)
    ? text
    : `=?UTF-8?B?${Buffer.from(text, 'utf8').toString('base64')}?=`
}

function wrapBase64(s, width = 76) {
  const lines = []
  for (let i = 0; i < s.length; i += width) lines.push(s.slice(i, i + width))
  return lines.join('\r\n')
}

function buildMessage({ from, to, subject, epubPath }) {
  const epubName = path.basename(epubPath)
  const boundary = `----pagecraft-${Date.now()}`
  const attachment = wrapBase64(fs.readFileSync(epubPath).toString('base64'))
  const body = [subject, '', 'Sent automatically by the pagecraft build script.'].join('\r\n')

  return [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${encodeHeader(subject)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    '',
    body,
    `--${boundary}`,
    'Content-Type: application/epub+zip',
    'Content-Transfer-Encoding: base64',
    `Content-Disposition: attachment; filename="${epubName}"`,
    '',
    attachment,
    `--${boundary}--`,
    ''
  ].join('\r\n')
}

// Minimal SMTP client (lockstep request/response, STARTTLS upgrade).
function smtpClient(host, port) {
  let transport = net.connect(port, host)
  transport.setEncoding('utf8')
  const waiters = []
  let buf = ''

  const failWaiters = (e) => {
    while (waiters.length) waiters.shift().reject(e)
  }

  transport.on('error', failWaiters)
  transport.on('close', () => failWaiters(new Error('SMTP connection closed')))

  const onData = (chunk) => {
    buf += chunk
    let idx
    while (waiters.length && (idx = buf.indexOf('\r\n')) !== -1) {
      const line = buf.slice(0, idx + 2)
      buf = buf.slice(idx + 2)
      const waiter = waiters[0]
      waiter.lines.push(line)
      // Multi-line replies continue with "NNN-"; the final line is "NNN ".
      if (/^\d{3} /.test(line)) {
        waiters.shift()
        if (/^[45]/.test(line)) waiter.reject(new Error(waiter.lines.join('').trim()))
        else waiter.resolve()
      }
    }
  }

  transport.on('data', onData)

  const queueWaiter = () => {
    let resolve
    let reject
    const promise = new Promise((res, rej) => {
      resolve = res
      reject = rej
    })
    waiters.push({ lines: [], resolve, reject })
    return promise
  }

  const command = (text) => {
    const promise = queueWaiter()
    transport.write(text + '\r\n')
    return promise
  }

  const sendRaw = (data) => {
    const promise = queueWaiter()
    transport.write(data)
    return promise
  }

  const waitGreeting = () => queueWaiter()

  const upgradeToTls = (servername) =>
    new Promise((resolve, reject) => {
      transport.removeListener('data', onData)
      transport.removeListener('error', failWaiters)
      transport.removeListener('close', failWaiters)
      const tlsSocket = tls.connect({ socket: transport, servername }, () => {
        tlsSocket.setEncoding('utf8')
        tlsSocket.on('data', onData)
        tlsSocket.on('error', failWaiters)
        tlsSocket.on('close', () => failWaiters(new Error('SMTP connection closed')))
        transport = tlsSocket
        resolve()
      })
      tlsSocket.on('error', reject)
    })

  return { command, sendRaw, waitGreeting, upgradeToTls, end: () => transport.end() }
}

async function main() {
  const args = process.argv.slice(2)
  if (args.length !== 1) {
    console.error('Usage: send-to-kindle.mjs <file.epub>')
    process.exit(1)
  }

  const epubPath = path.resolve(args[0])
  if (!fs.existsSync(epubPath)) {
    console.error(`File not found: ${epubPath}`)
    process.exit(1)
  }

  const password = CONFIG.smtpPass.replace(/ /g, '') // Gmail app passwords ignore spaces
  if (/^x+$/.test(password)) {
    console.error('请先在脚本顶部的 CONFIG 里填好 Gmail 应用专用密码（smtpPass）')
    process.exit(1)
  }

  const subject = path.basename(epubPath).replace(/\.epub$/i, '')

  const message = buildMessage({ from: CONFIG.smtpUser, to: CONFIG.kindleEmail, subject, epubPath })

  const client = smtpClient(CONFIG.smtpHost, CONFIG.smtpPort)
  await client.waitGreeting()
  await client.command(`EHLO ${os.hostname()}`)
  await client.command('STARTTLS')
  await client.upgradeToTls(CONFIG.smtpHost)
  await client.command(`EHLO ${os.hostname()}`)
  await client.command('AUTH LOGIN')
  await client.command(Buffer.from(CONFIG.smtpUser, 'utf8').toString('base64'))
  await client.command(Buffer.from(password, 'utf8').toString('base64'))
  await client.command(`MAIL FROM:<${CONFIG.smtpUser}>`)
  await client.command(`RCPT TO:<${CONFIG.kindleEmail}>`)
  await client.command('DATA')

  // Dot-stuff: SMTP terminates DATA with a lone "." line.
  const stuffed = message
    .split('\r\n')
    .map((l) => (l.startsWith('.') ? `.${l}` : l))
    .join('\r\n')
  await client.sendRaw(`${stuffed}\r\n.\r\n`)
  client.end()

  console.log(`Sent to Kindle: ${path.basename(epubPath)} -> ${CONFIG.kindleEmail}`)
}

main().catch((e) => {
  console.error('Kindle send failed:', e.message || e)
  process.exit(1)
})
