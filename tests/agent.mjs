import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { chromium } from 'playwright-core'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { catalog, createDoc } from '../model.js'

// A local Chat Completions peer exercises the real Pi loop without sending data to a provider.
const requests = []
const directionAttempts = []
const perspectives = {
  'AI 应用开发': '接入模型，并通过流式响应展示生成结果。',
  'Java 后端开发': '用 Java 实现订单接口，优化数据库分页查询。',
  '软件测试': '维护订单回归用例，核对分页接口的返回结果。',
}
const peer = createServer(async (req, res) => {
  let raw = ''
  for await (const part of req) raw += part
  const body = JSON.parse(raw)
  requests.push({ body, url: req.url, authorization: req.headers.authorization })
  if (body.model === 'invalid') {
    res.writeHead(401, { 'Content-Type': 'application/json' })
    return res.end(JSON.stringify({ error: { message: 'invalid' } }))
  }
  const previous = body.messages.filter(m => m.role === 'tool')
  const result = index => previous[index] && JSON.parse(previous[index].content)
  const qa = result(3)?.id
  const dev = result(4)?.id
  const reviewing = body.messages.some(m => m.role === 'user' && JSON.stringify(m.content).includes('以下新稿仍与原稿'))
  const target = body.messages.find(m => m.role === 'user')?.content.match(/目标岗位为「([^」]+)」/)?.[1]
  if (target && !previous.length) directionAttempts.push(target)
  const skip = target === '软件测试' && directionAttempts.filter(role => role === target).length === 1
  const next = target ? [
    ['get_profile', {}],
    !skip && ['create_resume', { title: '定制稿', role: target }],
    ['update_section', { id: result(1)?.id, kind: 'project', items: [{ title: '订单系统', text: perspectives[target] }] }],
    ['check_layout', { id: result(1)?.id }],
  ][previous.length] : [
    ['get_profile', {}],
    ['list_templates', {}],
    ['list_templates', { ids: ['glacier', 'folio'] }],
    ['create_resume', { title: '测试版', role: '软件测试', stage: '实习' }],
    ['create_resume', { title: '开发版', role: 'Java 开发', stage: '校招' }],
    ['check_layout', { id: qa }],
    ['update_section', { id: qa, kind: 'project', items: [{ title: '订单系统', text: '负责订单接口回归测试' }] }],
    reviewing && ['update_section', { id: dev, kind: 'project', items: [{ title: '订单系统', text: '使用 Java 开发订单接口' }] }],
    ['check_layout', { id: dev }],
  ][previous.length]
  const delta = next ? { tool_calls: [{
    index: 0, type: 'function', id: 'call_' + previous.length,
    function: { name: next[0], arguments: JSON.stringify(next[1]) },
  }] } : { content: '两份草稿已完成' }
  res.writeHead(200, { 'Content-Type': 'text/event-stream' })
  for (const [chunk, finish_reason] of [[{ role: 'assistant', ...delta }, null], [{}, next ? 'tool_calls' : 'stop']]) {
    res.write('data: ' + JSON.stringify({
      id: 'chatcmpl-test', object: 'chat.completion.chunk', created: 100, model: body.model,
      choices: [{ index: 0, delta: chunk, finish_reason }],
    }) + '\n\n')
  }
  res.end('data: [DONE]\n\n')
})
peer.listen(0, '127.0.0.1')
await once(peer, 'listening')
const server = spawn(process.execPath, ['server.js'], {
  env: { ...process.env, PORT: '0' }, stdio: ['ignore', 'pipe', 'inherit'],
})
const errors = []
let browser
const client = new Client({ name: 'resume-test', version: '1.0.0' })
try {
  const url = await new Promise((resolve, reject) => {
    server.stdout.on('data', chunk => {
      const match = chunk.toString().match(/http:\/\/127\.0\.0\.1:\d+/)
      if (match) resolve(match[0])
    })
    server.once('exit', () => reject(Error('启动失败')))
  })
  browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
  const page = await browser.newPage({ viewport: { width: 1410, height: 950 } })
  page.setDefaultTimeout(10000)
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(url)
  const source = createDoc(false)
  source.title = '本人原稿'
  source.person.name = '林小山'
  source.person.phone = '13800000000'
  source.sections[2].items[0].text = '负责订单接口开发和测试'
  source.sections[3].items[0].text = 'Java'
  source.sections[4].hidden = true
  source.sections[4].items[0].text = '隐藏奖项'
  await page.setInputFiles('#restore', {
    name: 'resume.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(source)),
  })
  await page.waitForSelector('#sheets .piece')
  await page.locator('#doc').click()
  await page.locator('#fileMenu').getByText('AI 工作台').click()
  const area = page.locator('#agent')
  const toggle = name => area.getByRole('switch', { name })
  const field = name => area.getByLabel(name)
  assert.equal(await toggle('内置 AI').getAttribute('aria-checked'), 'false')
  assert.equal(await toggle('MCP').getAttribute('aria-checked'), 'false')
  assert.equal((await fetch(url + '/mcp')).status, 401)
  await field('补充经历').fill('负责接口回归测试')
  await toggle('内置 AI').click()
  await field('Base URL').fill('http://127.0.0.1:' + peer.address().port + '/v1/')
  await field('模型 ID').fill('local-test')
  await field('API Key').fill('fake-test-model-key')
  await field('生成要求').fill('生成软件测试和开发两份简历')
  await area.getByText('开始生成').click()
  await area.getByRole('status').filter({ hasText: '生成结束' }).or(area.getByRole('alert')).first().waitFor()
  assert.deepEqual(await area.getByRole('alert').allTextContents(), [])
  const papers = area.locator('.agent-draft')
  assert.equal(await papers.count(), 2)
  assert.match(await papers.first().innerText(), /接口回归测试/)
  assert.doesNotMatch(await papers.last().innerText(), /接口回归测试/)
  assert.match(await papers.last().innerText(), /林小山/)
  assert.match(await papers.last().innerText(), /使用 Java 开发订单接口/)
  assert.match(await papers.first().innerText(), /软件测试开发（实习）/)
  assert.equal(await papers.first().locator('.paper.glacier').count(), 1)
  assert.equal(await papers.last().locator('.paper.folio').count(), 1)
  assert.equal(requests[0].url, '/v1/chat/completions')
  assert.equal(requests[0].authorization, 'Bearer fake-test-model-key')
  assert.equal(requests[0].body.model, 'local-test')
  assert.match(JSON.stringify(requests[0].body.messages), /逐份用 update_section/)
  assert.doesNotMatch(JSON.stringify(requests), /林小山|13800000000|隐藏奖项/)
  assert.ok(!JSON.stringify(requests).includes(process.cwd()))
  const history = requests.at(-1).body.messages
  const results = history.filter(m => m.role === 'tool').map(m => JSON.parse(m.content))
  assert.equal(results[1].length, 24)
  assert.match(results[2][0].fictionalExamples.project.join(' '), /下单、退款和优惠券/)
  assert.doesNotMatch(JSON.stringify(results[2]), /example\.com|大学|科技有限公司/)
  assert.equal(results[3].reference.id, 'glacier')
  assert.equal(results[4].reference.id, 'folio')
  assert.equal(results[5].duplicateBody, true)
  assert.equal(results[5].originalBody, true)
  assert.equal(results.at(-1).originalBody, false)
  assert.equal(results.at(-1).duplicateBody, false)
  assert.equal(JSON.parse(history.at(-1).content).pages, 1)
  assert.match(JSON.stringify(history), /负责接口回归测试/)
  assert.equal(requests[0].body.tools.length, 7)
  await papers.first().getByText('保存副本').click()
  await field('模型 ID').fill('invalid')
  await area.getByText('继续生成').click()
  await area.getByRole('alert').waitFor()
  assert.equal(requests.at(-1).body.model, 'invalid')
  await toggle('内置 AI').click()
  await toggle('MCP').click()
  const token = await field('Bearer 令牌').inputValue()
  const headers = { Authorization: 'Bearer ' + token }
  await client.connect(new StreamableHTTPClientTransport(new URL(url + '/mcp'), { requestInit: { headers } }))
  const call = async (name, args = {}) => {
    const result = await client.callTool({ name, arguments: args })
    assert.ok(!result.isError, result.content[0].text)
    return JSON.parse(result.content[0].text)
  }
  assert.equal((await client.listTools()).tools.length, 7)
  assert.deepEqual(await call('list_resumes'), [])
  assert.equal((await call('get_profile')).notes, '负责接口回归测试')
  const draft = await call('create_resume', { title: '岗位定制', role: '后端开发', template: 'glacier', stage: '社招' })
  assert.equal(draft.reference.id, 'formal')
  assert.equal(draft.sections[0].kind, 'work')
  await papers.last().locator('.paper.glacier').waitFor()
  const demo = catalog.find(t => t.key === 'formal')
  const [guide] = await call('list_templates', { ids: [demo.key] })
  assert.equal(guide.fictionalExamples.project[0], demo.method)
  const copied = await client.callTool({ name: 'update_section', arguments: {
    id: draft.id, kind: 'project', items: [{ text: demo.method }],
  } })
  assert.ok(copied.isError)
  assert.match(copied.content[0].text, /直接引用模板示例/)
  assert.doesNotMatch(JSON.stringify((await call('get_resume', { id: draft.id })).sections), /按商户拆分结算任务/)
  await call('update_section', { id: draft.id, kind: 'project', items: [{ text: '订单接口开发' }] })
  assert.equal((await call('check_layout', { id: draft.id })).pages, 1)
  assert.match(await papers.last().innerText(), /订单接口开发/)
  const closed = page.waitForResponse(res => res.url() === url + '/agent/close')
  await toggle('MCP').click()
  await closed
  assert.equal((await fetch(url + '/mcp', { headers })).status, 401)
  await page.locator('.home-nav a[href="#resumes"]').click()
  await page.waitForSelector('.resume-card')
  assert.equal(await page.locator('.resume-card').count(), 2)
  assert.match(await page.innerText('#resumes'), /本人原稿/)
  assert.match(await page.innerText('#resumes'), /测试版/)
  const profile = page.locator('#profile')
  await page.getByRole('link', { name: '个人中心' }).click()
  for (const [label, value] of Object.entries({
    姓名: '林溪', 手机号码: '13700000000', 电子邮箱: 'lin@example.org', 求职意向: '测试开发',
    所在城市: '成都', 工作经验: '两年', 学校名称: '示例学院',
    项目经历: '维护订单回归用例，用 Java 实现订单接口并优化分页，接入模型并展示流式结果。',
  })) await profile.getByLabel(label, { exact: true }).fill(value)
  await profile.getByText('更多信息', { exact: true }).click()
  await profile.getByRole('button', { name: '添加自定义信息' }).click()
  await profile.getByLabel('字段名称').fill('备用联系')
  await profile.getByLabel('字段内容').fill('local-only-123')
  const projects = profile.locator('[data-kind="project"]')
  await projects.getByRole('button', { name: '添加项目经历' }).click()
  await projects.getByLabel('项目名称').last().fill('预约平台')
  await projects.getByLabel('担任角色').last().fill('接口开发')
  await projects.getByLabel('项目链接').last().fill('https://example.org/booking')
  await projects.getByRole('button', { name: '上移第 2 段' }).click()
  await profile.getByRole('button', { name: '添加资料模块' }).click()
  await profile.getByRole('button', { name: '证书资质', exact: true }).click()
  await profile.getByLabel('证书名称').fill('软件设计师')
  await page.reload()
  assert.equal(await profile.getByLabel('姓名').inputValue(), '林溪')
  assert.equal(await projects.getByLabel('项目名称').first().inputValue(), '预约平台')
  assert.match(await projects.getByLabel('项目经历 2').inputValue(), /维护订单回归用例/)
  assert.equal(await profile.getByLabel('证书名称').inputValue(), '软件设计师')
  await page.locator('.home-nav a[href="#templates"]').click()
  await page.getByRole('button', { name: '我的内容', exact: true }).click()
  const preview = page.locator('.cat-preview').first()
  await preview.getByText('预约平台', { exact: false }).first().waitFor({ state: 'attached' })
  assert.match(await preview.textContent(), /软件设计师/)
  await page.getByRole('link', { name: '个人中心' }).click()
  await profile.getByText('用我的资料制作简历').click()
  assert.equal(await field('简历来源').inputValue(), 'profile')
  assert.ok(await toggle('MCP').isDisabled())
  await toggle('内置 AI').click()
  await field('Base URL').fill('http://127.0.0.1:' + peer.address().port + '/v1')
  await field('模型 ID').fill('local-test')
  await field('API Key').fill('fake-test-model-key')
  await field('生成要求').fill('根据我的个人资料生成简历')
  await area.getByText('开始生成').click()
  await area.getByRole('status').filter({ hasText: '生成结束' }).waitFor()
  const sent = requests.at(-1).body.messages
  const facts = JSON.parse(sent.find(m => m.role === 'tool').content)
  assert.equal(facts.role, '测试开发')
  assert.equal(facts.city, '成都')
  assert.equal(facts.years, '两年')
  const items = facts.sections.find(s => s.kind === 'project').items
  assert.equal(items.length, 2)
  assert.equal(items[0].title, '预约平台')
  assert.equal(items[0].sub, '接口开发')
  assert.equal(items[0].link, 'https://example.org/booking')
  assert.match(items[1].text, /维护订单回归用例/)
  assert.equal(facts.sections.find(s => s.kind === 'certificates').items[0].title, '软件设计师')
  assert.match(JSON.stringify(facts.sections), /示例学院/)
  assert.doesNotMatch(JSON.stringify(requests), /林溪|13700000000|lin@example.org/)
  assert.match(await papers.first().innerText(), /林溪/)
  assert.match(await papers.first().innerText(), /13700000000/)
  assert.match(await papers.first().innerText(), /local-only-123/)
  // Start from a fresh workspace. One skipped target must not erase the other results.
  await page.reload()
  assert.equal(await field('简历来源').inputValue(), 'profile')
  await toggle('内置 AI').click()
  await field('Base URL').fill('http://127.0.0.1:' + peer.address().port + '/v1')
  await field('模型 ID').fill('local-test')
  await field('API Key').fill('fake-test-model-key')
  assert.equal(await field('生成要求').inputValue(), '')
  for (const name of ['AI 应用开发', '软件测试', 'Java 后端开发'])
    await area.getByRole('button', { name, exact: true }).click()
  const startRequest = requests.length
  await area.getByText('生成 3 份简历', { exact: true }).click()
  await area.getByRole('status').filter({ hasText: '已生成 2 / 3 份' }).waitFor({ timeout: 25000 })
  assert.equal(await papers.count(), 2)
  const firstTwo = await papers.allInnerTexts()
  await area.getByRole('button', { name: '重试软件测试' }).click()
  await area.getByRole('status').filter({ hasText: '已生成 3 / 3 份' }).waitFor()
  assert.deepEqual(directionAttempts, ['AI 应用开发', '软件测试', 'Java 后端开发', '软件测试'])
  assert.equal(await papers.count(), 3)
  assert.deepEqual((await papers.allInnerTexts()).slice(0, 2), firstTwo)
  for (const [role, content] of Object.entries(perspectives)) {
    const draft = papers.filter({ hasText: role + '简历' })
    assert.equal(await draft.count(), 1)
    assert.ok((await draft.innerText()).includes(content))
    assert.match(await draft.innerText(), /林溪/)
  }
  const runs = requests.slice(startRequest).filter(r => r.body.messages.filter(m => m.role === 'tool').length === 1)
  assert.equal(runs.length, 4)
  for (const request of runs) {
    const input = JSON.parse(request.body.messages.find(m => m.role === 'tool').content)
    assert.deepEqual(input, facts)
  }
  assert.doesNotMatch(JSON.stringify(requests), /林溪|13700000000|lin@example.org|备用联系|local-only-123/)
  console.log('多段项目、证书与自定义联系方式保存、模板复用和 AI 选材隔离通过')
  console.log('刷新后直接选择三个岗位，独立复用完整资料，漏稿检测和单岗重试通过')
  await area.getByText('编辑个人资料').click()
  page.once('dialog', dialog => dialog.accept())
  await profile.getByText('清空个人资料').click()
  await page.reload()
  assert.equal(await profile.getByLabel('姓名').inputValue(), '')
  await page.locator('.home-nav a[href="#resumes"]').click()
  await page.waitForSelector('.resume-card')
  assert.equal(await page.locator('.resume-card').count(), 2)
  console.log('个人中心保存、AI 取材、本地联系方式回填与清空验证通过')
  assert.deepEqual(errors, [])
  console.log('Pi Chat Completions、实时双稿、资料隔离、MCP 和副本保存通过')
} finally {
  await client.close()
  await browser?.close()
  server.kill()
  peer.close()
}
