import { createClient } from 'npm:@supabase/supabase-js@2'

const CRON_SECRET = Deno.env.get('CRON_SECRET') ?? ''
const EMAIL_DAILY_BUDGET = 80 // Resend free plan = 100/day, shared with PIN-recovery emails

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
)

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

type Person = { id: string; name: string; email_notify?: boolean }

const NOTES = [
  "Today, deadlines can wait, assignments can wait, and lectures can definitely wait. It's your day. Wishing you a birthday filled with laughter, good food, and everything that makes you happy. 🎂❤️",

  "From surviving lectures and endless submissions to making memories along the way, we're glad you're part of this little chaos we call a class. Have an amazing birthday! 🥳",

  "May your days be full of good people, unexpected opportunities, beautiful memories, and absolutely zero runtime errors. Keep shining! ✨💻",

  "Here's to another year of dreams coming true, goals getting closer, and happiness finding you in the most unexpected ways. The whole class is wishing you the very best. Happy Birthday! 🎈",

  "If there's one thing you deserve today, it's a break from all the academic chaos. No assignments, no deadlines, no attendance worries. Just cake, smiles, and a fantastic birthday! 🍰",

  "A classroom is just a room until the people in it make it memorable. We're happy to have you as part of ours. Here's to many more memories together. Happy Birthday! ❤️"
];

const CLASS_LINES = [
  "Go wish them in person, or drop a message. It'll take ten seconds and make their whole day. 🎈",
  "Bonus points if you wish them before everyone else does. 😏🥳",
  "A wish, a hug, or an unreasonable amount of cake. Pick any one. 🍰",
]

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0

function todayIST() {
  const ist = new Date(Date.now() + 5.5 * 3600 * 1000)
  return { day: ist.getUTCDate(), month: ist.getUTCMonth() + 1, year: ist.getUTCFullYear() }
}

function resendConfig() {
  return {
    apiKey: Deno.env.get('RESEND_API_KEY'),
    // Optional: a personal-looking sender just for birthdays (see step 3)
    from: Deno.env.get('BIRTHDAY_FROM') ?? Deno.env.get('EMAIL_FROM'),
    siteUrl: Deno.env.get('SITE_URL') ?? '',
  }
}

function personEmail(name: string, siteUrl: string) {
  const note = pick(NOTES)
  const html = `<!doctype html>
<html><body style="margin:0;padding:24px 12px;background:#FFF8E7;font-family:'Trebuchet MS',Arial,sans-serif;color:#1A1A1A;">
  <div style="max-width:480px;margin:0 auto;background:#ffffff;border:3px solid #1A1A1A;border-radius:20px;box-shadow:5px 5px 0 #1A1A1A;overflow:hidden;">
    <div style="background:#FFD966;padding:26px 20px;border-bottom:3px solid #1A1A1A;text-align:center;">
      <div style="font-size:54px;line-height:1;">🎂</div>
      <div style="font-size:24px;font-weight:bold;margin-top:10px;">Happy Birthday, ${esc(name)}!</div>
    </div>
    <div style="padding:22px 20px;">
      <p style="font-size:16px;line-height:1.6;margin:0;">${esc(note)}</p>
      <p style="font-size:16px;line-height:1.6;margin:16px 0 0;">🎁 <b>There's a surprise for you at undefined.cs.</b> Go open it!</p>
      ${siteUrl ? `<a href="${esc(siteUrl)}" style="display:inline-block;margin-top:18px;background:#C4B8FF;color:#1A1A1A;text-decoration:none;font-weight:bold;border:3px solid #1A1A1A;border-radius:14px;padding:12px 20px;box-shadow:3px 3px 0 #1A1A1A;">Open your surprise →</a>` : ''}
      <p style="font-size:15px;margin:20px 0 0;">With love,<br><b>your classmates at undefined.cs</b> 💛</p>
    </div>
  </div>
</body></html>`

  const text = `Hi ${name},\n\nHappy birthday! 🎂\n\n${note}\n\n🎁 There's a surprise for you at undefined.cs. Go open it!${siteUrl ? `\n${siteUrl}` : ''}\n\nWith love,\nyour classmates at undefined.cs 💛`
  return { html, text }
}

function classEmail(birthdayName: string, recipientName: string, siteUrl: string) {
  const line = pick(CLASS_LINES)
  const html = `<!doctype html>
<html><body style="margin:0;padding:24px 12px;background:#FFF8E7;font-family:'Trebuchet MS',Arial,sans-serif;color:#1A1A1A;">
  <div style="max-width:480px;margin:0 auto;background:#ffffff;border:3px solid #1A1A1A;border-radius:20px;box-shadow:5px 5px 0 #1A1A1A;overflow:hidden;">
    <div style="background:#FFB5C5;padding:26px 20px;border-bottom:3px solid #1A1A1A;text-align:center;">
      <div style="font-size:54px;line-height:1;">🎉</div>
      <div style="font-size:22px;font-weight:bold;margin-top:10px;">It's ${esc(birthdayName)}'s birthday today!</div>
    </div>
    <div style="padding:22px 20px;">
      <p style="font-size:16px;line-height:1.6;margin:0;">Hey ${esc(recipientName)} 👋</p>
      <p style="font-size:16px;line-height:1.6;margin:12px 0 0;">Today belongs to <b>${esc(birthdayName)}</b>. ${esc(line)}</p>
      ${siteUrl ? `<a href="${esc(siteUrl)}" style="display:inline-block;margin-top:20px;background:#FFD966;color:#1A1A1A;text-decoration:none;font-weight:bold;border:3px solid #1A1A1A;border-radius:14px;padding:11px 18px;box-shadow:3px 3px 0 #1A1A1A;">Open undefined.cs →</a>` : ''}
    </div>
  </div>
  <p style="max-width:480px;margin:14px auto 0;font-size:12px;color:#6B6B6B;text-align:center;">
    You're getting this because you're in the undefined.cs class.<br>
    Don't want emails? Open the app → Profile → Notifications → turn off emails.
  </p>
</body></html>`

  const text = [
    `It's ${birthdayName}'s birthday today! 🎉`,
    '',
    `Hey ${recipientName},`,
    `Today belongs to ${birthdayName}. ${line}`,
    siteUrl ? `\n${siteUrl}` : '',
    '',
    "Don't want emails? App → Profile → Notifications → turn off emails.",
  ].join('\n')
  return { html, text }
}


// "Claim" a slot in the log first, so two runs at once can never both send
async function claim(userId: string, year: number, kind: 'person' | 'class') {
  const { error } = await admin.from('birthday_emails').insert({ user_id: userId, year, kind })
  if (!error) return 'ok'
  return error.code === '23505' ? 'already sent' : `log error: ${error.message}`
}

async function unclaim(userId: string, year: number, kind: 'person' | 'class') {
  await admin.from('birthday_emails').delete()
    .eq('user_id', userId).eq('year', year).eq('kind', kind)
}

async function takeBudget(n: number) {
  const { data } = await admin.rpc('take_email_budget', { p_count: n, p_max: EMAIL_DAILY_BUDGET })
  return data === true
}

// Email to the birthday person
async function sendPersonEmail(person: Person, year: number, test: boolean) {
  const { apiKey, from, siteUrl } = resendConfig()
  if (!apiKey || !from) return { status: 'email not configured' }
  if (!test && person.email_notify === false) return { status: 'opted out' }

  if (!test) {
    const c = await claim(person.id, year, 'person')
    if (c !== 'ok') return { status: c }
  }
  const undo = async () => {
    if (!test) await unclaim(person.id, year, 'person')
  }

  if (!test && !(await takeBudget(1))) {
    await undo()
    return { status: 'daily email budget reached' }
  }

  const { data: u } = await admin.auth.admin.getUserById(person.id)
  const to = u?.user?.email
  if (!to) {
    await undo()
    return { status: 'no email' }
  }

  const { html, text } = personEmail(person.name, siteUrl)
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject: `🎂 Happy Birthday, ${person.name}!`, html, text }),
  })
  if (!res.ok) {
    console.error('resend failed (person)', res.status, (await res.text()).slice(0, 300))
    await undo()
    return { status: `resend ${res.status}` }
  }
  return { status: 'sent' }
}

// Email to the rest of the class (everyone except the birthday person, minus opt-outs)
async function sendClassEmail(person: Person, year: number, test: boolean) {
  const { apiKey, from, siteUrl } = resendConfig()
  if (!apiKey || !from) return { status: 'email not configured' }

  if (!test) {
    const c = await claim(person.id, year, 'class')
    if (c !== 'ok') return { status: c }
  }
  const undo = async () => {
    if (!test) await unclaim(person.id, year, 'class')
  }

  const { data: profs } = await admin.from('profiles').select('id, name, email_notify')
  const { data: usersData } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 })
  const emailById = new Map((usersData?.users ?? []).map((u) => [u.id, u.email]))

  // Test mode only sends a preview to the birthday person's own address
  const recipients = (profs ?? [])
    .filter((p) => (test ? p.id === person.id : p.id !== person.id && p.email_notify))
    .map((p) => ({ name: p.name as string, email: emailById.get(p.id) }))
    .filter((r) => r.email)

  if (!recipients.length) {
    await undo()
    return { status: 'no recipients' }
  }
  if (!test && !(await takeBudget(recipients.length))) {
    await undo()
    return { status: 'daily email budget reached' }
  }

  const batch = recipients.map((r) => {
    const { html, text } = classEmail(person.name, r.name, siteUrl)
    return {
      from,
      to: [r.email as string],
      subject: `🎂 It's ${person.name}'s birthday today!`,
      html,
      text,
    }
  })

  const res = await fetch('https://api.resend.com/emails/batch', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(batch),
  })
  if (!res.ok) {
    console.error('resend failed (class)', res.status, (await res.text()).slice(0, 300))
    await undo()
    return { status: `resend ${res.status}` }
  }
  return { status: 'sent', recipients: recipients.length }
}

Deno.serve(async (req) => {
  if (!CRON_SECRET || req.headers.get('x-cron-secret') !== CRON_SECRET) {
    return json({ error: 'unauthorized' }, 401)
  }

  try {
    const body = await req.json().catch(() => ({}))
    const { day, month, year } = todayIST()

    // Test mode: ignores the date and the log
    //   { "test_roll": 12 }                        -> birthday email, sent to roll 12
    //   { "test_roll": 12, "test_class": true }    -> class email preview, sent ONLY to roll 12
    if (body?.test_roll) {
      const { data: p } = await admin
        .from('profiles').select('id, name, email_notify').eq('roll_no', body.test_roll).single()
      if (!p) return json({ error: 'no such roll number' }, 404)
      if (body.test_class) return json({ test_class: await sendClassEmail(p, year, true) })
      return json({ test: await sendPersonEmail(p, year, true) })
    }

    // Feb 29 birthdays get celebrated on Feb 28 in non-leap years
    const days = month === 2 && day === 28 && !isLeap(year) ? [28, 29] : [day]
    const { data: people, error } = await admin
      .from('profiles').select('id, name, email_notify')
      .eq('birth_month', month).in('birth_day', days)
    if (error) throw error

    const results = []
    for (const p of people ?? []) {
      const personResult = await sendPersonEmail(p, year, false)
      await sleep(600) // stay under Resend's per-second limit
      const classResult = await sendClassEmail(p, year, false)
      results.push({ name: p.name, person: personResult, class: classResult })
      await sleep(600)
    }

    console.log('birthday run:', JSON.stringify({ day, month, year, results }))
    return json({ day, month, results })
  } catch (err) {
    console.error(err)
    return json({ error: 'server error' }, 500)
  }
})