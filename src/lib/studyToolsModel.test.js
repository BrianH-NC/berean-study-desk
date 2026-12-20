import test from 'node:test'
import assert from 'node:assert/strict'
import { reviewResult, packetHtml, packetText } from './studyToolsModel.js'
test('review scheduling resets difficult cards, caps intervals, and handles month boundaries',()=>{
 const now=new Date(2026,0,31,12),card={stage:0,reviews:2}
 assert.equal(reviewResult(card,'again',now).due_date,'2026-02-01')
 assert.equal(reviewResult(card,'good',now).due_date,'2026-02-03')
 assert.equal(reviewResult({...card,stage:6},'good',now).stage,6)
 assert.equal(reviewResult({...card,stage:3},'hard',now).stage,2)
 assert.equal(reviewResult(card,'good',now).reviews,3)
 assert.throws(()=>reviewResult(card,'bad',now))
})
test('packets escape executable HTML, preserve selected order and omit unselected content',()=>{
 const items=[{title:'<script>alert(1)</script>',citation:'A & B',body:'<img src=x onerror=alert(1)>\nNext line'},{title:'Second',body:'Body'}]
 const html=packetHtml('My <packet>',items)
 assert.ok(!html.includes('<script>'));assert.ok(!html.includes('<img'))
 assert.ok(html.includes('&lt;img'));assert.ok(html.includes('A &amp; B'))
 assert.ok(html.indexOf('&lt;script&gt;')<html.indexOf('<h2>Second'))
 const md=packetText('Study',items);assert.match(md,/Next line/);assert.match(md,/## Second/)
})
