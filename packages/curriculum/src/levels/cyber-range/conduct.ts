import type { Level } from '@codegames/shared';
import { code } from '../../helpers';
import { lang } from '../../localize';

/** range-conduct levels, in play order. The ethics gate: both labs require this concept. */
export const conductLevels: Level[] = [
  {
    id: 'range-conduct-1',
    conceptId: 'range-conduct',
    title: 'Permission First',
    role: 'intro',
    game: 'predict-output',
    mode: 'hybrid',
    prompt: 'Security testers agree on a **scope** before they start: the exact systems they may test, in writing. This check guards the test tools on a fictional ship. What does it print?',
    reinforces: ['input-validation'],
    choices: {
      python: ['True\nFalse\nFalse', 'True\nTrue\nFalse', 'True\nFalse\nTrue', 'False\nFalse\nFalse'],
      javascript: ['true\nfalse\nfalse', 'true\ntrue\nfalse', 'true\nfalse\ntrue', 'false\nfalse\nfalse'],
    },
    hints: [
      'Read `may test` as two questions: is there permission, **and** is this system on the list?',
      'The second call asks about a system on the list, but permission is missing.',
      '`engine.ship.test` belongs to the same ship. Is it in `SCOPE`?',
    ],
    code: code(
      `
      SCOPE = ["login.ship.test", "notes.ship.test"]

      def may_test(host, has_permission):
          if not has_permission:
              return False
          return host in SCOPE

      print(may_test("notes.ship.test", True))
      print(may_test("notes.ship.test", False))
      print(may_test("engine.ship.test", True))
      `,
      `
      const SCOPE = ["login.ship.test", "notes.ship.test"];

      function mayTest(host, hasPermission) {
        if (!hasPermission) {
          return false;
        }
        return SCOPE.includes(host);
      }

      console.log(mayTest("notes.ship.test", true));
      console.log(mayTest("notes.ship.test", false));
      console.log(mayTest("engine.ship.test", true));
      `,
    ),
    takeaway: 'You need **both**: written permission, and a target inside the agreed scope. A system that is nearby, or owned by the same people, is still off limits if it isn\'t listed. Testing without permission can be a crime, even if you only meant to help.',
  },
  {
    id: 'range-conduct-2',
    conceptId: 'range-conduct',
    title: 'Scope Checker',
    role: 'combine',
    game: 'build-it',
    mode: 'guided',
    prompt: `The fictional ship's scope list has two kinds of rule:\n\n- \`notes.ship.test\` means exactly that host\n- \`*.labs.ship.test\` means any host that **ends with** \`.labs.ship.test\`\n\nWrite ${lang('`in_scope(host, scope)`', '`inScope(host, scope)`')} so it returns whether any rule matches. Then read hosts until \`done\`, and print \`TEST: HOST\` or \`STOP: HOST\`.`,
    reinforces: ['input-validation'],
    hints: [
      lang('A wildcard rule starts with `*`: check `rule.startswith("*.")`.', 'A wildcard rule starts with `*`: check `rule.startsWith("*.")`.'),
      lang('`rule[1:]` drops the star and keeps the dot: `.labs.ship.test`. Then use `host.endswith(...)`.', '`rule.slice(1)` drops the star and keeps the dot: `.labs.ship.test`. Then use `host.endsWith(...)`.'),
      'Keep the dot. Without it, `fakelabs.ship.test` would match too.',
    ],
    starterCode: code(
      `
      SCOPE = ["notes.ship.test", "*.labs.ship.test"]

      def in_scope(host, scope):
          # Return True if any rule matches this host.
          return True

      while True:
          host = input()
          if host == "done":
              break
          if in_scope(host, SCOPE):
              print(f"TEST: {host}")
          else:
              print(f"STOP: {host}")
      `,
      `
      const SCOPE = ["notes.ship.test", "*.labs.ship.test"];

      function inScope(host, scope) {
        // Return true if any rule matches this host.
        return true;
      }

      while (true) {
        const host = prompt();
        if (host === "done") {
          break;
        }
        if (inScope(host, SCOPE)) {
          console.log(\`TEST: \${host}\`);
        } else {
          console.log(\`STOP: \${host}\`);
        }
      }
      `,
    ),
    solution: code(
      `
      SCOPE = ["notes.ship.test", "*.labs.ship.test"]

      def in_scope(host, scope):
          for rule in scope:
              if rule.startswith("*.") and host.endswith(rule[1:]):
                  return True
              if host == rule:
                  return True
          return False

      while True:
          host = input()
          if host == "done":
              break
          if in_scope(host, SCOPE):
              print(f"TEST: {host}")
          else:
              print(f"STOP: {host}")
      `,
      `
      const SCOPE = ["notes.ship.test", "*.labs.ship.test"];

      function inScope(host, scope) {
        for (const rule of scope) {
          if (rule.startsWith("*.") && host.endsWith(rule.slice(1))) {
            return true;
          }
          if (host === rule) {
            return true;
          }
        }
        return false;
      }

      while (true) {
        const host = prompt();
        if (host === "done") {
          break;
        }
        if (inScope(host, SCOPE)) {
          console.log(\`TEST: \${host}\`);
        } else {
          console.log(\`STOP: \${host}\`);
        }
      }
      `,
    ),
    tests: [
      {
        name: 'four hosts',
        input: 'notes.ship.test\nengine.ship.test\none.labs.ship.test\nnotes.ship.test.evil.test\ndone',
        expectedOutput: 'TEST: notes.ship.test\nSTOP: engine.ship.test\nTEST: one.labs.ship.test\nSTOP: notes.ship.test.evil.test',
      },
      {
        name: 'look-alikes',
        input: 'fakelabs.ship.test\nlabs.ship.test\na.b.labs.ship.test\ndone',
        expectedOutput: 'STOP: fakelabs.ship.test\nSTOP: labs.ship.test\nTEST: a.b.labs.ship.test',
        hidden: true,
      },
      {
        name: 'a different scope',
        input: 'done',
        expectedOutput: { python: 'True False False', javascript: 'true false false' },
        harness: {
          python: 'print(in_scope("a.test", ["b.test", "a.test"]), in_scope("a.test", []), in_scope("x.a.test", ["a.test"]))',
          javascript: 'console.log(inScope("a.test", ["b.test", "a.test"]), inScope("a.test", []), inScope("x.a.test", ["a.test"]));',
        },
        hidden: true,
      },
    ],
    takeaway: 'A scope list is an **allow-list**: anything it doesn\'t name is off limits. The small details matter. Dropping one dot would have put `fakelabs.ship.test`, a system you have no permission for, inside your scope.',
  },
  {
    id: 'range-conduct-3',
    conceptId: 'range-conduct',
    title: 'The Report',
    role: 'integrate',
    game: 'build-it',
    mode: 'guided',
    prompt: `You found a weak spot on the fictional ship. The useful part of the job is the **report**. Read three lines: the finding, the impact and the fix.\n\n- If the fix is empty, print only \`Not ready: say how to fix it.\`\n- Otherwise print \`Finding: ...\`, \`Impact: ...\` and \`Fix: ...\` on three lines\n\nReports get forwarded, so they must never contain a real password. Write \`redact(text, secrets)\`, which replaces **every** copy of each secret with \`[hidden]\`, and use it on all three lines.`,
    reinforces: ['input-validation', 'passwords'],
    hints: [
      lang('`text.replace(secret, "[hidden]")` replaces every copy, and gives back a new string.', '`text.replaceAll(secret, "[hidden]")` replaces every copy, and gives back a new string.'),
      'Loop over `secrets`, updating `text` each time, then return it.',
      'Check for the empty fix first, before you print anything.',
    ],
    starterCode: code(
      `
      SECRETS = ["open4sesame", "tr0mbone"]

      def redact(text, secrets):
          # Replace every copy of every secret with [hidden].
          return text

      finding = input()
      impact = input()
      fix = input()
      # Print the report, or say it isn't ready.
      `,
      `
      const SECRETS = ["open4sesame", "tr0mbone"];

      function redact(text, secrets) {
        // Replace every copy of every secret with [hidden].
        return text;
      }

      const finding = prompt();
      const impact = prompt();
      const fix = prompt();
      // Print the report, or say it isn't ready.
      `,
    ),
    solution: code(
      `
      SECRETS = ["open4sesame", "tr0mbone"]

      def redact(text, secrets):
          for secret in secrets:
              text = text.replace(secret, "[hidden]")
          return text

      finding = input()
      impact = input()
      fix = input()
      if fix.strip() == "":
          print("Not ready: say how to fix it.")
      else:
          print(f"Finding: {redact(finding, SECRETS)}")
          print(f"Impact: {redact(impact, SECRETS)}")
          print(f"Fix: {redact(fix, SECRETS)}")
      `,
      `
      const SECRETS = ["open4sesame", "tr0mbone"];

      function redact(text, secrets) {
        for (const secret of secrets) {
          text = text.replaceAll(secret, "[hidden]");
        }
        return text;
      }

      const finding = prompt();
      const impact = prompt();
      const fix = prompt();
      if (fix.trim() === "") {
        console.log("Not ready: say how to fix it.");
      } else {
        console.log(\`Finding: \${redact(finding, SECRETS)}\`);
        console.log(\`Impact: \${redact(impact, SECRETS)}\`);
        console.log(\`Fix: \${redact(fix, SECRETS)}\`);
      }
      `,
    ),
    tests: [
      {
        name: 'a complete report',
        input: 'Login accepts open4sesame for ana\nAnyone can read her notes\nReset the password and add a lockout',
        expectedOutput: 'Finding: Login accepts [hidden] for ana\nImpact: Anyone can read her notes\nFix: Reset the password and add a lockout',
      },
      {
        name: 'no fix yet',
        input: 'Login accepts tr0mbone\nAnyone can log in\n ',
        expectedOutput: 'Not ready: say how to fix it.',
      },
      {
        name: 'secrets on every line',
        input: 'tr0mbone and tr0mbone\nopen4sesame works too\nStop using tr0mbone',
        expectedOutput: 'Finding: [hidden] and [hidden]\nImpact: [hidden] works too\nFix: Stop using [hidden]',
        hidden: true,
      },
      {
        name: 'other secrets',
        input: 'a\nb\nc',
        expectedOutput: 'x [hidden] y [hidden]',
        harness: { python: 'print(redact("x k1 y k2", ["k1", "k2"]))', javascript: 'console.log(redact("x k1 y k2", ["k1", "k2"]));' },
        hidden: true,
      },
    ],
    takeaway: 'A good report says what is wrong, why it matters and **how to fix it**, and it leaks nothing new. Send it privately to the owner and give them time to fix the problem before anyone else hears about it. That is called **responsible disclosure**.',
  },
];
