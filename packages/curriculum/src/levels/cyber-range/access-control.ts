import type { Level } from '@codegames/shared';
import { code } from '../../helpers';
import { lang } from '../../localize';
import { compose } from '../side-security/shared';

const NOTES = code(
  `
  # Each note: number, owner, text.
  NOTES = [["1", "ana", "Water the ferns"], ["2", "bob", "Vault code is on my desk"], ["3", "ana", "Buy space tea"]]
  `,
  `
  // Each note: number, owner, text.
  const NOTES = [["1", "ana", "Water the ferns"], ["2", "bob", "Vault code is on my desk"], ["3", "ana", "Buy space tea"]];
  `,
);

const FIND_NOTE = code(
  `
  def find_note(notes, number):
      for note in notes:
          if note[0] == number:
              return note
      return None
  `,
  `
  function findNote(notes, number) {
    for (const note of notes) {
      if (note[0] === number) {
        return note;
      }
    }
    return null;
  }
  `,
);

/** lab-access-control levels, in play order. Lab 2: IDOR, scored on the fix. */
export const accessControlLevels: Level[] = [
  {
    id: 'lab-access-control-1',
    conceptId: 'lab-access-control',
    title: 'Whose Note?',
    role: 'intro',
    game: 'predict-output',
    mode: 'hybrid',
    prompt: 'A fictional ship keeps everyone\'s notes in one list. Ana is signed in, and she changes the note number in her request. What does the ship print?',
    reinforces: ['input-validation'],
    choices: {
      python: ['Water the ferns\nVault code is on my desk', 'Water the ferns\nNot found.', 'Water the ferns\nWater the ferns', 'Not found.\nVault code is on my desk'],
      javascript: ['Water the ferns\nVault code is on my desk', 'Water the ferns\nNot found.', 'Water the ferns\nWater the ferns', 'Not found.\nVault code is on my desk'],
    },
    hints: [
      'Follow the loop: which parts of each note does it look at?',
      '`user` is passed in. Does any line ever use it?',
    ],
    code: code(
      `
      NOTES = [["1", "ana", "Water the ferns"], ["2", "bob", "Vault code is on my desk"]]

      def read_note(user, number):
          for note in NOTES:
              if note[0] == number:
                  return note[2]
          return "Not found."

      print(read_note("ana", "1"))
      print(read_note("ana", "2"))
      `,
      `
      const NOTES = [["1", "ana", "Water the ferns"], ["2", "bob", "Vault code is on my desk"]];

      function readNote(user, number) {
        for (const note of NOTES) {
          if (note[0] === number) {
            return note[2];
          }
        }
        return "Not found.";
      }

      console.log(readNote("ana", "1"));
      console.log(readNote("ana", "2"));
      `,
    ),
    takeaway: 'Ana was signed in, but nobody asked whether note 2 was **hers**. Knowing who someone is (authentication) is not the same as deciding what they may do (**authorization**). Reaching other people\'s data by changing a number is called an **insecure direct object reference** (IDOR), and it is one of the most common holes in real apps.',
  },
  {
    id: 'lab-access-control-2',
    conceptId: 'lab-access-control',
    title: 'Ask Before You Answer',
    role: 'combine',
    game: 'build-it',
    mode: 'guided',
    prompt: `Fix the fictional ship's ${lang('`read_note(user, number)`', '`readNote(user, number)`')}. It should return the text only if the note belongs to \`user\`, or if \`user\` is \`captain\`.\n\nOtherwise return \`Not found.\`: the **same** answer whether the note is missing or belongs to someone else.\n\nThe program reads \`USER NUMBER\` lines until \`done\`.`,
    reinforces: ['input-validation', 'range-conduct'],
    hints: [
      'You already have the note when the number matches. Its owner is `note[1]`.',
      lang('Allowed means `note[1] == user or user == "captain"`.', 'Allowed means `note[1] === user || user === "captain"`.'),
      'If it isn\'t allowed, don\'t print a special message. Let the function reach the same `Not found.` line.',
    ],
    starterCode: compose(
      NOTES,
      code(
        `
        def read_note(user, number):
            for note in NOTES:
                if note[0] == number:
                    return note[2]
            return "Not found."

        while True:
            line = input()
            if line == "done":
                break
            user, number = line.split(" ")
            print(read_note(user, number))
        `,
        `
        function readNote(user, number) {
          for (const note of NOTES) {
            if (note[0] === number) {
              return note[2];
            }
          }
          return "Not found.";
        }

        while (true) {
          const line = prompt();
          if (line === "done") {
            break;
          }
          const [user, number] = line.split(" ");
          console.log(readNote(user, number));
        }
        `,
      ),
    ),
    solution: compose(
      NOTES,
      code(
        `
        def read_note(user, number):
            for note in NOTES:
                if note[0] == number and (note[1] == user or user == "captain"):
                    return note[2]
            return "Not found."

        while True:
            line = input()
            if line == "done":
                break
            user, number = line.split(" ")
            print(read_note(user, number))
        `,
        `
        function readNote(user, number) {
          for (const note of NOTES) {
            if (note[0] === number && (note[1] === user || user === "captain")) {
              return note[2];
            }
          }
          return "Not found.";
        }

        while (true) {
          const line = prompt();
          if (line === "done") {
            break;
          }
          const [user, number] = line.split(" ");
          console.log(readNote(user, number));
        }
        `,
      ),
    ),
    tests: [
      { name: 'your own notes', input: 'ana 1\nbob 2\nana 3\ndone', expectedOutput: 'Water the ferns\nVault code is on my desk\nBuy space tea' },
      { name: 'other people\'s notes', input: 'ana 2\nbob 1\nana 9\ndone', expectedOutput: 'Not found.\nNot found.\nNot found.' },
      { name: 'the captain, and a stranger', input: 'captain 1\ncaptain 2\ncaptain 9\nzed 1\ndone', expectedOutput: 'Water the ferns\nVault code is on my desk\nNot found.\nNot found.', hidden: true },
    ],
    takeaway: 'The check belongs where the data is read, so nothing can skip it. One shared answer matters too: if the ship said "That is Bob\'s note", anyone could learn which notes exist, and whose they are, just by counting upward.',
  },
  {
    id: 'lab-access-control-3',
    conceptId: 'lab-access-control',
    title: 'Lab 2: Crew Notes',
    role: 'integrate',
    game: 'build-it',
    mode: 'guided',
    prompt: `**Target:** the notes service of a fictional ship. The first line is the name of the person who **signed in**. After that come requests until \`quit\`:\n\n- \`READ 2\` prints the text\n- \`EDIT 2 new text\` prints \`Saved.\`\n- \`DELETE 2\` prints \`Deleted.\`\n\nThe service has two holes. It never checks who owns a note, and it believes a request that says \`as=NAME\`.\n\n1. Write \`allowed(user, action, owner)\`. Owners may do anything with their own notes. The \`captain\` may also \`READ\` and \`DELETE\` any note, but not \`EDIT\` it.\n2. Use it for **every** action. A missing or forbidden note prints \`Not found.\`\n3. Only the signed-in name counts. Drop any \`as=NAME\` word from the request and ignore it.`,
    reinforces: ['input-validation', 'range-conduct', 'boss-security'],
    hints: [
      'In `allowed`, handle the owner first. Then the captain, for two of the three actions.',
      lang('Find the note once, near the top of the loop. If `note is None or not allowed(...)`, print `Not found.` and `continue`.', 'Find the note once, near the top of the loop. If `note === null || !allowed(...)`, print `Not found.` and `continue`.'),
      'Keep the loop that removes the `as=` word, but delete the line that changes `user`.',
    ],
    starterCode: compose(
      NOTES,
      FIND_NOTE,
      code(
        `
        # Write allowed(user, action, owner) here.

        signed_in = input()
        while True:
            request = input()
            if request == "quit":
                break
            user = signed_in
            words = []
            for word in request.split(" "):
                if word.startswith("as="):
                    user = word[3:]
                else:
                    words.append(word)
            action = words[0]
            note = find_note(NOTES, words[1])
            if note is None:
                print("Not found.")
            elif action == "READ":
                print(note[2])
            elif action == "EDIT":
                note[2] = " ".join(words[2:])
                print("Saved.")
            elif action == "DELETE":
                NOTES.remove(note)
                print("Deleted.")
        `,
        `
        // Write allowed(user, action, owner) here.

        const signedIn = prompt();
        while (true) {
          const request = prompt();
          if (request === "quit") {
            break;
          }
          let user = signedIn;
          const words = [];
          for (const word of request.split(" ")) {
            if (word.startsWith("as=")) {
              user = word.slice(3);
            } else {
              words.push(word);
            }
          }
          const action = words[0];
          const note = findNote(NOTES, words[1]);
          if (note === null) {
            console.log("Not found.");
          } else if (action === "READ") {
            console.log(note[2]);
          } else if (action === "EDIT") {
            note[2] = words.slice(2).join(" ");
            console.log("Saved.");
          } else if (action === "DELETE") {
            NOTES.splice(NOTES.indexOf(note), 1);
            console.log("Deleted.");
          }
        }
        `,
      ),
    ),
    solution: compose(
      NOTES,
      FIND_NOTE,
      code(
        `
        def allowed(user, action, owner):
            if user == owner:
                return True
            return user == "captain" and action in ["READ", "DELETE"]

        signed_in = input()
        while True:
            request = input()
            if request == "quit":
                break
            words = []
            for word in request.split(" "):
                if not word.startswith("as="):
                    words.append(word)
            action = words[0]
            note = find_note(NOTES, words[1])
            if note is None or not allowed(signed_in, action, note[1]):
                print("Not found.")
            elif action == "READ":
                print(note[2])
            elif action == "EDIT":
                note[2] = " ".join(words[2:])
                print("Saved.")
            elif action == "DELETE":
                NOTES.remove(note)
                print("Deleted.")
        `,
        `
        function allowed(user, action, owner) {
          if (user === owner) {
            return true;
          }
          return user === "captain" && ["READ", "DELETE"].includes(action);
        }

        const signedIn = prompt();
        while (true) {
          const request = prompt();
          if (request === "quit") {
            break;
          }
          const words = [];
          for (const word of request.split(" ")) {
            if (!word.startsWith("as=")) {
              words.push(word);
            }
          }
          const action = words[0];
          const note = findNote(NOTES, words[1]);
          if (note === null || !allowed(signedIn, action, note[1])) {
            console.log("Not found.");
          } else if (action === "READ") {
            console.log(note[2]);
          } else if (action === "EDIT") {
            note[2] = words.slice(2).join(" ");
            console.log("Saved.");
          } else if (action === "DELETE") {
            NOTES.splice(NOTES.indexOf(note), 1);
            console.log("Deleted.");
          }
        }
        `,
      ),
    ),
    tests: [
      { name: 'your own notes still work', input: 'ana\nREAD 1\nEDIT 1 Ferns are done\nREAD 1\nDELETE 3\nREAD 3\nquit', expectedOutput: 'Water the ferns\nSaved.\nFerns are done\nDeleted.\nNot found.' },
      { name: 'someone else\'s note', input: 'ana\nREAD 2\nEDIT 2 hello\nDELETE 2\nREAD 9\nquit', expectedOutput: 'Not found.\nNot found.\nNot found.\nNot found.' },
      { name: 'pretending to be Bob', input: 'ana\nREAD 2 as=bob\nas=captain DELETE 2\nREAD 1 as=bob\nquit', expectedOutput: 'Not found.\nNot found.\nWater the ferns', hidden: true },
      { name: 'the captain', input: 'captain\nREAD 2\nEDIT 2 hello\nREAD 2\nDELETE 2\nREAD 2\nquit', expectedOutput: 'Vault code is on my desk\nNot found.\nVault code is on my desk\nDeleted.\nNot found.', hidden: true },
      {
        name: 'the rule on its own',
        input: 'ana\nquit',
        expectedOutput: { python: 'True True False False', javascript: 'true true false false' },
        harness: {
          python: 'print(allowed("zed", "EDIT", "zed"), allowed("captain", "DELETE", "zed"), allowed("captain", "EDIT", "zed"), allowed("amy", "READ", "zed"))',
          javascript: 'console.log(allowed("zed", "EDIT", "zed"), allowed("captain", "DELETE", "zed"), allowed("captain", "EDIT", "zed"), allowed("amy", "READ", "zed"));',
        },
        hidden: true,
      },
    ],
    takeaway: 'The fix is one rule in one place, asked on **every** request, using a name the server already knows. Never let a request say who it is from. Note what the captain can\'t do: giving each role only what it needs is called **least privilege**.',
  },
];
