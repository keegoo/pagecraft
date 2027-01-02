#!/usr/bin/env node

import fs from 'node:fs'
import net from 'node:net'
import tls from 'node:tls'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// 读取与脚本同目录的 scripts/.env（KEY=value 每行一条；值可用单/双引号包裹）
function readEnv() {
  const envPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '.env')
  if (!fs.existsSync(envPath)) return {}
  const env = {}
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const i = line.indexOf('=')
    if (i === -1) continue
    const key = line.slice(0, i).trim()
    if (!key) continue
    let value = line.slice(i + 1).trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    env[key] = value
  }
  return env
}

// 返回 SMTP 配置；.env 缺失或某项未填时回退到占位符（main() 会检测占位符并报错）。
function getConfig() {
  const env = readEnv()
  return {
    kindleEmail: env.KINDLE_EMAIL || 'email.name@kindle.com',
    smtpUser: env.SMTP_USER || 'email.name@gmail.com',
    // Gmail 应用专用密码：16 位，空格随意。
    smtpPass: env.SMTP_PASS || 'xxxx xxxx xxxx xxxx',

    smtpHost: 'smtp.gmail.com',
    smtpPort: 587
  }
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

  const config = getConfig()

  const password = config.smtpPass.replace(/ /g, '') // Gmail app passwords ignore spaces
  if (/^x+$/.test(password)) {
    console.error('请把 SMTP_PASS（以及 KINDLE_EMAIL / SMTP_USER）写入 scripts/.env，或修改 getConfig() 里的占位符')
    process.exit(1)
  }

  const subject = path.basename(epubPath).replace(/\.epub$/i, '')

  const message = buildMessage({ from: config.smtpUser, to: config.kindleEmail, subject, epubPath })

  const client = smtpClient(config.smtpHost, config.smtpPort)
  await client.waitGreeting()
  await client.command(`EHLO ${os.hostname()}`)
  await client.command('STARTTLS')
  await client.upgradeToTls(config.smtpHost)
  await client.command(`EHLO ${os.hostname()}`)
  await client.command('AUTH LOGIN')
  await client.command(Buffer.from(config.smtpUser, 'utf8').toString('base64'))
  await client.command(Buffer.from(password, 'utf8').toString('base64'))
  await client.command(`MAIL FROM:<${config.smtpUser}>`)
  await client.command(`RCPT TO:<${config.kindleEmail}>`)
  await client.command('DATA')

  // Dot-stuff: SMTP terminates DATA with a lone "." line.
  const stuffed = message
    .split('\r\n')
    .map((l) => (l.startsWith('.') ? `.${l}` : l))
    .join('\r\n')
  await client.sendRaw(`${stuffed}\r\n.\r\n`)
  client.end()

  console.log(`Sent to Kindle: ${path.basename(epubPath)} -> ${config.kindleEmail}`)
}

main().catch((e) => {
  console.error('Kindle send failed:', e.message || e)
  process.exit(1)
})
