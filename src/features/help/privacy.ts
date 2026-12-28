import type { Part } from "./text";

/** Change this date with every change to what the page says. */
export const privacyChanged = "28 December 2026";

/** What the app really does, in plain words. Check each sentence against the code before changing it. docs/PRIVACY.md has the details. */
export const privacyParts: Part[] = [
  {
    id: "short",
    title: "The short version",
    blocks: [
      {
        list: [
          "Only your family can open your family's stories, drawings and recipes. Nothing is public.",
          "A parent hears each story first. The child gets it only after a yes, and without the ending.",
          "We ask for first names only. Supabase holds a number for a parent's browser in place of an email. No last names and no photos of people. A parent may add a grandparent's phone number, but doesn't have to.",
          "A company called Sarvam turns recordings into text. That is how the story cards are made.",
          "Real calls inside Nearhome, between two phones, are not recorded, and no computer listens to them. The demo's practice call talks to a computer called Asha, and Sarvam may keep a recording of it.",
          "There are no ads and no visitor tracking. A family's voices are never copied. In the demo, a grown-up can choose to hear their own story in English in a computer copy of their own voice, the clip goes to Sarvam for that one job, and Nearhome keeps neither.",
          "You can remove a story, or the whole family.",
        ],
      },
      { withConnect: "One kind of call is recorded: a call that Asha connects between a button phone and your family's phone. It goes through Sarvam, and Sarvam records what the two people say too. It is off until a parent turns it on." },
      "Nearhome is an early version, made for the Sarvam Year-End Hackathon. No outside expert has checked its security yet. Please keep that in mind when you decide what to record.",
    ],
  },
  {
    id: "who-sees-what",
    title: "Who can see what",
    blocks: [
      "Each phone belongs to one person in the family. The database checks who is asking, every time.",
      {
        rows: [
          { name: "The full recording", text: "Parents, and the grandparent who told the story. The database refuses other grandparents in the family." },
          { name: "The bedtime copy, without the ending", text: "The whole family, once a parent has said yes." },
          { name: "Everything said, as text", text: "Parents, and the grandparent who told the story." },
          { name: "Story cards and words", text: "Parents and grandparents. Children see approved stories only, up to the place where bedtime stops." },
          { name: "Drawings", text: "The whole family." },
          { name: "A question in the child's own voice", text: "The grandparent who told the story, parents, and the phone it was recorded on. The database refuses other grandparents in the family." },
          { name: "A computer's guess about a story", text: "Parents only. It is two yes or no answers, and holds no words of the story." },
          { name: "Recipes and their photos", text: "Parents and grandparents, including the photo for every grandparent in the family. Children once a parent has said yes." },
          { name: "A short message from a grandparent to the parents", text: "Parents, and the grandparent who recorded it. Never children, and not the other grandparents." },
          { name: "A planned call, and when a grandparent is free", text: "Parents, and that grandparent." },
        ],
      },
      "A parent's phone can open everything. If your child uses your phone, they could find the full recording there too.",
      "The person who runs Nearhome looks after the database and could technically reach what is stored in it.",
    ],
  },
  {
    id: "what-we-ask",
    title: "What we ask for",
    blocks: [
      {
        rows: [
          { name: "A parent", text: "First name only. No email and no password. Supabase holds a number for this browser in place of an email. Accounts made before December 27, 2026 still sign in with an email and a password." },
          { name: "A grandparent", text: "First name, what the child calls them, and the language they tell stories in." },
          { name: "A child", text: "First name. No age, no email, no photo." },
        ],
      },
      { withConnect: "For calls that Asha connects, a parent also saves the number of the family's own phone. Only parents see it. It goes to Sarvam when a call is connected." },
      "Then there is what your family makes: recordings, story text, drawings, questions and recipes. We also note who agreed to what, and when.",
      "Your browser keeps a cookie so that you stay signed in. For a family started without an account, this browser is the only way back: if its data is cleared, or you open Nearhome in another browser, you can't come back to that family. It also keeps recordings, drawings and recipe photos that are not sent yet.",
      "A story can be recorded or chosen from a sound file already on the phone. A recipe photo is cleaned on the phone before it is sent: hidden camera details are dropped and it is reduced to a JPEG of at most 2 MB. The original photo is not sent or kept.",
    ],
  },
  {
    id: "companies",
    title: "Which companies get what, and why",
    blocks: [
      "Nearhome can't do everything by itself. These companies do a part of the work, and each has its own privacy rules.",
      {
        rows: [
          { name: "Supabase", text: "Keeps the sign-ins, the database and all files: names, sign-in details, recordings, text, drawings and photos. It also passes on who is ringing when somebody calls." },
          { name: "Vercel", text: "Runs the website. What goes from Nearhome to Sarvam passes through it." },
          { name: "Sarvam", text: "Turns recordings into text and makes the cards. The next part says exactly what it gets." },
          { name: "Resend", text: "Sends the mail that confirms an account and the mail for a new password, only for accounts made before December 27, 2026. It gets the parent's email address and that mail." },
          { name: "Cloudflare", text: "Helps two phones find each other for a call. It sees their internet addresses, and never the sound." },
          { name: "WhatsApp", text: "Only if you tap to send a message there. The message with a grandparent's private link also holds your child's first name. A child's link holds the child's name. Messages about a question or a call hold neither a name nor a private link." },
        ],
      },
      "Like every website, the companies that run Nearhome see the internet address of each phone that opens it.",
      "Calls may later use a company called Metered, for phones that can't reach each other directly. It is not switched on today. We will change this page when it is.",
    ],
  },
  {
    id: "sarvam",
    title: "What goes to Sarvam",
    blocks: [
      {
        list: [
          "The whole recording of a story, with everything that can be heard in it. The grandparent is told this before they agree.",
          "The text of the story, to make cards, to put it into English, and to guess whether the ending slipped out or whether it may not suit a young child.",
          "The first names in your family and what the child calls each grandparent, so that they are heard right.",
          "The photo of a recipe, when somebody sends one. Everything on that page can be seen, so look at what else is written there.",
          "A short recording of your family's names, only if you tap “Say the names instead”. Nearhome does not keep that recording.",
          "A drawing, only if a parent agreed, and only when a grandparent taps to hear it. The picture goes without names and without the story. Writing on the drawing can be seen.",
          "For English in a visitor's own voice, only after a grown-up ticks the box: the first 14 seconds of their recording and the English lines of their story. Sarvam makes English speech that sounds like them, for that one job. The clip goes to Sarvam and Nearhome keeps neither the clip nor a saved voice; the English sounds stay in the visitor's browser with the story.",
          "For three questions about a visitor's story, after they tap “What can I ask?”, or “I'm alone” when there are no questions yet: the teller's name, the story's language, its title and the text of each card. Sarvam's Managed Agent reads the story's text and suggests the questions. Nearhome keeps the answer in the visitor's browser with the story.",
          "For the practice call, after a grown-up, or a child with a grown-up, taps “I'm a grown-up. Start”: the voice and what is said, the story's title, the teller's name, the three questions and the language. They go to Sarvam's Voice Agents. Sarvam may keep a recording of the practice call. No AI joins a real call between two phones.",
        ],
      },
      "“And then?” is asked by a computer's voice. That is one fixed sentence for each language. It says nothing about your family.",
      "A question in your child's own voice does not go to Sarvam.",
      "Sarvam decides how long it keeps what it gets, and we can't give you one number of days. For photos of recipes, its own pages name different times, up to 45 days. Removing something in Nearhome does not remove Sarvam's copy earlier.",
    ],
  },
  {
    id: "calls",
    title: "Calls",
    blocks: [
      "Voice goes encrypted from phone to phone. Nearhome does not record it, and no computer listens to it. The microphone is on from the tap until the call ends.",
      "To connect, the two phones learn each other's internet address. Nearhome keeps no list of calls.",
      "Calls are new. They have been tried on one computer, not yet between two real phones.",
      { withConnect: "Calls that Asha connects are not meant here. Those are recorded, see “Phone calls with Asha”." },
      "This part is about the real call inside Nearhome, between two phones. The practice call in the demo talks to a computer called Asha, not to a grandparent; what it sends to Sarvam is in “What goes to Sarvam”.",
    ],
  },
  {
    id: "asha",
    title: "Phone calls with Asha",
    onlyWithPhone: true,
    blocks: [
      "Anybody can ring our phone number. Asha answers. She is a computer helper and says so. She asks how the story of the thirsty crow ends, and listens. She asks for no name, address, code or money. Please don't tell her any.",
      {
        list: [
          "Sarvam handles the call. It gets the phone number you ring from and everything that is said, and it records the call. We ask Sarvam to delete it soon. How soon is a setting at Sarvam.",
          "Nearhome keeps no phone number of a caller and nothing of what was said. It keeps a scrambled code of the number, the time and the length, for about 30 days, to count calls and their cost.",
          "Say “stop” at any time, and Asha ends the call. Then the scrambled code also stays on a list of phones that don't want to be rung.",
        ],
      },
      { withoutConnect: "Asha is in no call of a family. She connects nobody, and Nearhome rings nobody. A normal phone call to a grandparent is made by your own phone, without her." },
      { withConnect: "When a grandparent rings who said yes to her, she says the first name of the child who asks and the title of the story. She may then connect the grandparent with the family's phone, and leaves the call. Sarvam carries this call and records all of it, also what the two people say to each other after she left. It gets both phone numbers." },
      { withConnect: "This happens only if a parent turned it on, the family's phone said yes to Asha, and the grandparent said yes to her and to recorded calls. Before each call she says again that it is recorded, and asks. Whoever answers the family's phone doesn't hear her, so tell everybody at home, also your child." },
      { withConnect: "To stop it, a parent taps “Stop connecting calls” under “People and settings”, or either phone says “stop” to Asha. Recordings that Sarvam already has can't be called back by us. How long they stay is a setting at Sarvam." },
      { withConnect: "Calls inside Nearhome are a different thing and are not recorded. A normal phone call is made by your own phone, without Asha." },
    ],
  },
  {
    id: "links",
    title: "Private links",
    blocks: [
      "Nobody needs a password now. Grandparents and children come in with a private link. It opens on one phone only, and waits 7 days to be opened. We store only a scrambled form of its secret.",
      "Whoever opens the link first is in. So send it to that person only, and not to a group.",
      "A parent can switch off a link that nobody has opened, or sign a phone out. From then on that phone gets nothing new. What is already open on its screen can go on for up to an hour, and so can an open call line. A recording that was never sent stays on that phone.",
    ],
  },
  {
    id: "children",
    title: "Children",
    blocks: [
      "Only a parent or guardian should set up a child here. Children don't make accounts.",
      "A child can hear approved stories, ask what happened next, call, and draw. They can't add people, let a story in, or delete anything.",
      "A child's voice is recorded only after a parent said yes for that child. A recording lasts up to 15 seconds, and it stays in the family. Nobody turns it into text.",
      { withConnect: "If a parent lets Asha connect calls, your child's voice is recorded in those calls as well. That is a yes of its own, for the whole family." },
      "A child's drawing is described by a computer only after a parent said yes for that child. On a parent's phone nobody knows which child it is, so there both of these need a yes for every child.",
      "A photo of a paper drawing is made anew on the phone before it is sent, so the place and the camera's details stay behind. What can be seen in the photo is sent.",
    ],
  },
  {
    id: "taking-back",
    title: "Taking back a yes",
    blocks: [
      "Both switches are under “People and settings”.",
      {
        rows: [
          { name: "Drawings", text: "Tap “Stop sending drawings”. No more drawings are sent. Descriptions that were already made are hidden, and are deleted with their drawing or story." },
          { name: "The child's voice", text: "Tap “Stop, and delete the recordings”. No new recording can be sent, no grandparent or child can open the old ones, and the recordings are deleted, those from parents' phones too. If a file can't be deleted at that moment, the page says so and you can try again." },
          { name: "A grandparent's voice", text: "A grandparent can remove any story they told. There is no separate switch for their yes." },
        ],
      },
      { withConnect: "Calls that Asha connects have a switch on the same page: “Stop connecting calls”. From then on she connects nobody." },
      "What Sarvam already has, or what is on its way at that moment, can't be called back by us.",
    ],
  },
  {
    id: "deleting",
    title: "Deleting",
    blocks: [
      {
        rows: [
          { name: "One story or recipe", text: "A parent can remove any. A grandparent can remove their own. Everything that belongs to it goes too: recording, cards, drawings and questions." },
          { name: "One drawing", text: "A parent can remove it in the family book." },
          { name: "The whole family", text: "The parent who set it up can delete it under “People and settings”. All files, names, stories, drawings, questions and links go." },
        ],
      },
      "This can't be undone, and Nearhome has no way yet to download everything first.",
      "One person can't be removed alone yet. A parent can sign their phone out and remove their stories.",
    ],
  },
  {
    id: "what-stays",
    title: "What stays after deleting",
    blocks: [
      {
        list: [
          "Notes of what the computer's work cost. They hold the parent's sign-in number, a story number, length, cost, tries and date. No names, and nothing that was said. They stay so that daily limits can't be reset.",
          "To stop misuse, for two days Nearhome keeps how often one internet address used the demo, only as a scrambled code that changes every day, never the address.",
          "The sign-in records, without a family. One made with an email before December 27, 2026 holds the email address. One made since holds only a number for the browser. There is no button to delete it, so write to us.",
          "What is still on people's own phones, and messages in WhatsApp.",
          "Copies at Sarvam, and in backups or logs of the companies above. They go by those companies' own rules.",
        ],
      },
    ],
  },
  {
    id: "without-account",
    title: "Trying it without an account",
    blocks: [
      "The sample family is made up. Asking and calling there are pretend, and your microphone stays off. A drawing you make stays in your browser. So does a list of the sample stories you heard, so that the next one is new.",
      "If you try your own story, the recording goes through our server to Sarvam and comes back as cards. Nearhome does not store the recording, the text or the cards on its servers. The story, its voice, the English sounds if a grown-up made them, the three questions if asked, and its drawing stay in your browser, and you can take them out in the family book. We note that somebody tried, with the time and the cost. To stop misuse, Nearhome keeps for two days how often one internet address used the demo, only as a scrambled code that changes every day, never the address. The sample family always works.",
      "In the demo you can also choose English in your own voice, ask Sarvam's helper for three questions, and practise the call with a computer called Asha. The “What goes to Sarvam” part says what each sends. The practice call is only with Asha, never with the grandparent.",
    ],
  },
  {
    id: "questions",
    title: "Ask us",
    blocks: [
      "Write to us with a question, or to have your sign-in account or family deleted. Please don't send recordings or pictures of children by mail.",
      { mail: true },
      "The code of Nearhome is public, so anyone can check what this page says.",
      { links: [{ label: "See the code on GitHub", href: "https://github.com/mitunmanav/Nearhome" }] },
    ],
  },
];
