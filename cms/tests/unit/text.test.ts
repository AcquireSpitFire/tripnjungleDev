// Text helpers: escaping, meta descriptions, the plain text format of the admin textareas
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { escapeHtml, jsonForScript } from '../../src/shared/html'
import { renderTemplate, summarize } from '../../src/web/render-template'
import { formattedTextToHtml, formattedTextToPlain } from '../../src/shared/text-format'
import { normalizeNewlines, operatorAddressLines, splitParagraphs } from '../../src/shared/text'
import { isSlug } from '../../src/shared/slug'
import { cleanText, isEmail } from '../../src/shared/http'

describe('escapeHtml', () => {
  it('escapes the five HTML characters', () => {
    assert.equal(
      escapeHtml(`<a href="x">'&'</a>`),
      '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;',
    )
  })

  it('turns null and undefined into an empty string', () => {
    assert.equal(escapeHtml(null), '')
    assert.equal(escapeHtml(undefined), '')
  })
})

describe('jsonForScript', () => {
  it('cannot end the script tag', () => {
    assert.equal(jsonForScript({ a: '</script>' }), '{"a":"\\u003c/script>"}')
  })
})

describe('summarize', () => {
  it('keeps short texts and collapses white space', () => {
    assert.equal(summarize('  a \n b  '), 'a b')
  })

  it('cuts long texts at a word boundary with an ellipsis', () => {
    const text = 'word '.repeat(50)
    const result = summarize(text, 20)

    assert.ok(result.length <= 20)
    assert.ok(result.endsWith('…'))
    assert.equal(result, 'word word word…')
  })
})

describe('renderTemplate', () => {
  it('inserts values in one pass, so "{{key}}" typed into a text stays literal', () => {
    const html = renderTemplate('order-thanks.html', {
      title: '{{description}}',
      description: 'should not appear twice',
    })

    assert.ok(html.includes('<title>{{description}}</title>'))
  })

  it('escapes {{values}}', () => {
    assert.ok(
      renderTemplate('order-thanks.html', { title: '<b>' }).includes('<title>&lt;b&gt;</title>'),
    )
  })
})

describe('text', () => {
  it('normalizes Windows line endings', () => {
    assert.equal(normalizeNewlines(' a\r\nb '), 'a\nb')
  })

  it('splits paragraphs at blank lines', () => {
    assert.deepEqual(splitParagraphs('a\nb\n\n \n c'), ['a\nb', 'c'])
    assert.deepEqual(splitParagraphs(null), [])
  })

  it('leaves out empty address lines', () => {
    assert.deepEqual(
      operatorAddressLines({
        operatorName: 'A',
        operatorStreet: ' ',
        operatorCity: 'B',
        operatorCountry: null,
      }),
      ['A', 'B'],
    )
  })
})

describe('formattedTextToHtml', () => {
  it('builds headings, lists and paragraphs and escapes every value', () => {
    assert.equal(
      formattedTextToHtml('## Title <x>\n\n- one\n- two\n\nline 1\nline 2'),
      '<h2>Title &lt;x&gt;</h2>\n<ul><li>one</li><li>two</li></ul>\n<p>line 1<br>line 2</p>',
    )
  })

  it('uses the given heading level', () => {
    assert.equal(formattedTextToHtml('## A', { headingLevel: 3 }), '<h3>A</h3>')
  })

  it('makes headings upper case in plain text', () => {
    assert.equal(formattedTextToPlain('## Terms\nText'), 'TERMS\nText')
  })
})

describe('isSlug', () => {
  it('accepts lower-case letters, digits and hyphens', () => {
    assert.equal(isSlug('exhibition-3'), true)
  })

  it('rejects everything else', () => {
    for (const value of ['', 'Upper', 'a b', 'a/b', 'x'.repeat(101), 3, null]) {
      assert.equal(isSlug(value), false, String(value))
    }
  })
})

describe('form values', () => {
  it('removes control characters, trims and limits', () => {
    assert.equal(cleanText(' a\u0000b\u0007c ', 10), 'abc')
    assert.equal(cleanText('abcdef', 3), 'abc')
    assert.equal(cleanText(5, 3), '')
  })

  it('checks e-mail addresses', () => {
    assert.equal(isEmail('a@b.at'), true)
    assert.equal(isEmail('a@b'), false)
    assert.equal(isEmail('a b@c.at'), false)
    assert.equal(isEmail('<a>@b.at'), false)
  })
})
