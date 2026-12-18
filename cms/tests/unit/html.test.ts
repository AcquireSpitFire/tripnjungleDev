// html`…`: escaping by default, SafeHtml only once
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { escapeHtml, html, trustedHtml } from '../../src/shared/html'
import { htmlMailLink, htmlParagraphs, htmlUrlLink } from '../../src/web/text-html'

describe('escapeHtml', () => {
  it('escapes the five characters', () => {
    assert.equal(
      escapeHtml(`<a href="x" title='y'>&</a>`),
      '&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;',
    )
    assert.equal(escapeHtml(null), '')
  })
})

describe('html', () => {
  it('escapes every value', () => {
    const text = '<script>alert("x")</script>'

    assert.equal(
      html`<p title="${text}">${text}</p>`.toString(),
      '<p title="&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;">&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;</p>',
    )
  })

  it('does not escape html`…` a second time', () => {
    const inner = html`<b>${'a & b'}</b>`

    assert.equal(html`<p>${inner}</p>`.toString(), '<p><b>a &amp; b</b></p>')
  })

  it('joins lists and leaves out null, undefined and false', () => {
    const items = ['<1>', '2'].map((item) => html`<li>${item}</li>`)

    assert.equal(html`<ul>${items}</ul>`.toString(), '<ul><li>&lt;1&gt;</li><li>2</li></ul>')
    assert.equal(html`${null}${undefined}${false}${0}`.toString(), '0')
  })

  it('keeps trusted HTML as it is', () => {
    assert.equal(html`${trustedHtml('<br>')}`.toString(), '<br>')
  })
})

describe('text as HTML', () => {
  it('turns paragraphs and lines into <p> and <br>, escaped', () => {
    assert.equal(
      String(htmlParagraphs('One <b>\nline two\n\nSecond')),
      '<p>One &lt;b&gt;<br>line two</p>\n<p>Second</p>',
    )
    assert.equal(htmlParagraphs('  '), null)
  })

  it('links only http(s) addresses and marks missing details', () => {
    assert.equal(htmlUrlLink('javascript:alert(1)'), null)
    assert.equal(
      String(htmlUrlLink('https://a.example/?x=1&y=2')),
      '<a href="https://a.example/?x=1&amp;y=2" rel="noopener">https://a.example/?x=1&amp;y=2</a>',
    )
    assert.equal(
      String(htmlMailLink('', 'E-mail')),
      '<mark>[E-mail – fill in under Admin → Site settings]</mark>',
    )
  })
})
