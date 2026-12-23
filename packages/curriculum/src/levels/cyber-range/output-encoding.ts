import type { Level } from '@codegames/shared';
import { code } from '../../helpers';
import { lang } from '../../localize';
import { compose } from '../side-security/shared';

const ESCAPE_HTML = code(
  `
  def escape_html(text):
      text = text.replace("&", "&amp;")
      text = text.replace("<", "&lt;")
      text = text.replace(">", "&gt;")
      text = text.replace('"', "&quot;")
      text = text.replace("'", "&#39;")
      return text
  `,
  `
  function escapeHtml(text) {
    return text
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }
  `,
);

const SEARCH_LOOP = code(
  `
  CARGO = ["fish & chips", "space tea", "tea <large>"]

  query = input()
  matches = []
  for item in CARGO:
      if query in item:
          matches.append(item)
  print(render_search(query, matches))
  `,
  `
  const CARGO = ["fish & chips", "space tea", "tea <large>"];

  const query = prompt();
  const matches = [];
  for (const item of CARGO) {
    if (item.includes(query)) {
      matches.push(item);
    }
  }
  console.log(renderSearch(query, matches));
  `,
);

/** lab-output-encoding levels, in play order. Lab 1: reflected XSS, scored on the fix. */
export const outputEncodingLevels: Level[] = [
  {
    id: 'lab-output-encoding-1',
    conceptId: 'lab-output-encoding',
    title: 'Text or Tag?',
    role: 'intro',
    game: 'predict-output',
    mode: 'hybrid',
    prompt: 'A web page is text with **tags** in it, like `<b>` for bold. This fictional greeting page joins a visitor\'s name straight into the page. The last line counts the bold tags. What does it print?',
    reinforces: ['input-validation'],
    choices: {
      python: ['<p>Hi Ada</p>\n<p>Hi <b>Ada</b></p>\n1', '<p>Hi Ada</p>\n<p>Hi Ada</p>\n0', '<p>Hi Ada</p>\n<p>Hi <b>Ada</b></p>\n0', '<p>Hi Ada</p>\n<p>Hi &lt;b&gt;Ada&lt;/b&gt;</p>\n0'],
      javascript: ['<p>Hi Ada</p>\n<p>Hi <b>Ada</b></p>\n1', '<p>Hi Ada</p>\n<p>Hi Ada</p>\n0', '<p>Hi Ada</p>\n<p>Hi <b>Ada</b></p>\n0', '<p>Hi Ada</p>\n<p>Hi &lt;b&gt;Ada&lt;/b&gt;</p>\n0'],
    },
    hints: [
      '`+` joins text exactly as it is. Nothing gets removed or changed.',
      'The second visitor typed a tag as part of their name, so that tag ends up in the page.',
    ],
    code: code(
      `
      def greeting(name):
          return "<p>Hi " + name + "</p>"

      print(greeting("Ada"))
      print(greeting("<b>Ada</b>"))
      print(greeting("<b>Ada</b>").count("<b>"))
      `,
      `
      function greeting(name) {
        return "<p>Hi " + name + "</p>";
      }

      console.log(greeting("Ada"));
      console.log(greeting("<b>Ada</b>"));
      console.log(greeting("<b>Ada</b>").split("<b>").length - 1);
      `,
    ),
    takeaway: 'The browser can\'t tell which tags came from you and which came from a visitor. Here it was only bold text. If a visitor can add a `<script>` tag, their code runs in **someone else\'s** browser. That is **cross-site scripting** (XSS).',
  },
  {
    id: 'lab-output-encoding-2',
    conceptId: 'lab-output-encoding',
    title: 'Escape Artist',
    role: 'combine',
    game: 'bug-hunt',
    mode: 'guided',
    prompt: `The fix for the fictional page is **escaping**: swap each special character for a code that the browser shows as plain text.\n\n| Character | Code |\n|---|---|\n| \`&\` | \`&amp;\` |\n| \`<\` | \`&lt;\` |\n| \`>\` | \`&gt;\` |\n| \`"\` | \`&quot;\` |\n| \`'\` | \`&#39;\` |\n\nThis ${lang('`escape_html`', '`escapeHtml`')} has two bugs: it damages its own work, and it forgets the quotes. Fix both.`,
    reinforces: ['input-validation', 'encoding'],
    hints: [
      'Try it on `<`. After the first swap you have `&lt;`. What does the `&` swap do to that?',
      'Swap `&` **first**, while the only `&` characters are the visitor\'s own.',
      lang('Add two more swaps for `"` and `\'`. Write the double quote as `\'"\'`.', 'Add two more swaps for `"` and `\'`. Write the double quote as `\'"\'`.'),
    ],
    starterCode: code(
      `
      def escape_html(text):
          text = text.replace("<", "&lt;")
          text = text.replace(">", "&gt;")
          text = text.replace("&", "&amp;")
          return text

      print(escape_html(input()))
      `,
      `
      function escapeHtml(text) {
        return text
          .replaceAll("<", "&lt;")
          .replaceAll(">", "&gt;")
          .replaceAll("&", "&amp;");
      }

      console.log(escapeHtml(prompt()));
      `,
    ),
    solution: compose(ESCAPE_HTML, code('print(escape_html(input()))', 'console.log(escapeHtml(prompt()));')),
    tests: [
      { name: 'a tag', input: '<b>Ada</b>', expectedOutput: '&lt;b&gt;Ada&lt;/b&gt;' },
      { name: 'an ordinary &', input: 'fish & chips', expectedOutput: 'fish &amp; chips' },
      { name: 'quotes', input: `"it's"`, expectedOutput: '&quot;it&#39;s&quot;' },
      { name: 'text that already looks escaped', input: '&lt; means <', expectedOutput: '&amp;lt; means &lt;', hidden: true },
    ],
    takeaway: 'Escaping doesn\'t delete anything: visitors see exactly what they typed, and the browser never treats it as a tag. The order matters, because `&` is part of every code you add. In real projects, use the escaping built into your framework. This one is for learning how it works.',
  },
  {
    id: 'lab-output-encoding-3',
    conceptId: 'lab-output-encoding',
    title: 'Lab 1: The Echoing Search',
    role: 'integrate',
    game: 'build-it',
    mode: 'guided',
    prompt: `**Target:** the cargo search page of a fictional ship. It repeats your search back to you, so a link with a tag in the search text would run in the browser of whoever clicks it.\n\nFix ${lang('`render_search(query, results)`', '`renderSearch(query, results)`')} so that **nothing from outside** can become a tag or break out of the \`value="..."\` quotes. Keep the page the same for normal searches.\n\n1. Bring your ${lang('`escape_html`', '`escapeHtml`')} from the last level.\n2. Use it on every outside value, at the moment you put it in the page.\n\nThe cargo names were typed in by crew members, so they come from outside too.`,
    reinforces: ['input-validation', 'encoding', 'range-conduct'],
    hints: [
      'Find each place where a variable is joined into the page. There are three, plus the "No results" line.',
      'Search text such as `"><b>` closes the `value` quote and starts a tag. Escaping the quote stops that.',
      'Don\'t escape the finished page: that would break your own tags. Escape each value as you add it.',
    ],
    starterCode: compose(
      code(
        `
        # Bring your escape_html(text) here.

        def render_search(query, results):
            page = '<input value="' + query + '">\\n'
            if len(results) == 0:
                return page + "<p>No results for " + query + "</p>"
            page += "<h1>Results for " + query + "</h1>"
            for item in results:
                page += "\\n<li>" + item + "</li>"
            return page
        `,
        `
        // Bring your escapeHtml(text) here.

        function renderSearch(query, results) {
          let page = '<input value="' + query + '">\\n';
          if (results.length === 0) {
            return page + "<p>No results for " + query + "</p>";
          }
          page += "<h1>Results for " + query + "</h1>";
          for (const item of results) {
            page += "\\n<li>" + item + "</li>";
          }
          return page;
        }
        `,
      ),
      SEARCH_LOOP,
    ),
    solution: compose(
      ESCAPE_HTML,
      code(
        `
        def render_search(query, results):
            safe = escape_html(query)
            page = '<input value="' + safe + '">\\n'
            if len(results) == 0:
                return page + "<p>No results for " + safe + "</p>"
            page += "<h1>Results for " + safe + "</h1>"
            for item in results:
                page += "\\n<li>" + escape_html(item) + "</li>"
            return page
        `,
        `
        function renderSearch(query, results) {
          const safe = escapeHtml(query);
          let page = '<input value="' + safe + '">\\n';
          if (results.length === 0) {
            return page + "<p>No results for " + safe + "</p>";
          }
          page += "<h1>Results for " + safe + "</h1>";
          for (const item of results) {
            page += "\\n<li>" + escapeHtml(item) + "</li>";
          }
          return page;
        }
        `,
      ),
      SEARCH_LOOP,
    ),
    tests: [
      { name: 'a normal search', input: 'space', expectedOutput: '<input value="space">\n<h1>Results for space</h1>\n<li>space tea</li>' },
      {
        name: 'a search that tries to add a tag',
        input: '"><b>hi</b>',
        expectedOutput: '<input value="&quot;&gt;&lt;b&gt;hi&lt;/b&gt;">\n<p>No results for &quot;&gt;&lt;b&gt;hi&lt;/b&gt;</p>',
      },
      { name: 'stored names are outside text too', input: 'tea', expectedOutput: '<input value="tea">\n<h1>Results for tea</h1>\n<li>space tea</li>\n<li>tea &lt;large&gt;</li>', hidden: true },
      { name: 'an ordinary & still reads right', input: '& c', expectedOutput: '<input value="&amp; c">\n<h1>Results for &amp; c</h1>\n<li>fish &amp; chips</li>', hidden: true },
      {
        name: 'hostile text in both places',
        input: 'space',
        expectedOutput: `<input value="&#39;&lt;i&gt;">\n<h1>Results for &#39;&lt;i&gt;</h1>\n<li>&lt;script&gt;&quot;x&quot;&lt;/script&gt;</li>`,
        harness: {
          python: `print(render_search("'<i>", ['<script>"x"</script>']))`,
          javascript: `console.log(renderSearch("'<i>", ['<script>"x"</script>']));`,
        },
        hidden: true,
      },
    ],
    takeaway: 'The fix has one rule: **escape every outside value at the moment you output it**, including values from your own database. Checking input is still useful, but it can\'t replace escaping, because `fish & chips` is a perfectly good name. Real sites add a second layer, a Content Security Policy, in case one spot is missed.',
  },
];
