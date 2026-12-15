/**
 * The text of each guide (docs/25, Sprint 13, C3). Kept apart from `guides.ts` so that the pages that only list
 * guides do not carry the text: only the guide page imports this file.
 */
import type { ContentBlock } from "./academy";

const p = (text: string): ContentBlock => ({ type: "paragraph", text });
const h = (text: string): ContentBlock => ({ type: "heading", text });
const ul = (...items: string[]): ContentBlock => ({ type: "list", items });
const ol = (...items: string[]): ContentBlock => ({ type: "list", ordered: true, items });
const note = (text: string, tone?: "tip" | "warning" | "info"): ContentBlock => ({
  type: "note",
  text,
  ...(tone ? { tone } : {}),
});
const code = (text: string, language = "text"): ContentBlock => ({ type: "code", language, text });

export const GUIDE_BODIES: Readonly<Record<string, ContentBlock[]>> = {
  "what-is-a-computer": [
    p(
      "A computer is a machine that follows instructions. You give it information, it works on that information, it can keep the result, and it shows you an answer. Once you see those four steps, every computer you meet, from a phone to a laptop in an office, starts to make sense.",
    ),
    h("The four things every computer does"),
    ol(
      "Input: you give the computer information, for example by typing or touching the screen.",
      "Processing: the computer works on that information.",
      "Storage: the computer keeps it so you can open it later.",
      "Output: the computer shows you the result.",
    ),
    p(
      "Typing a message on a phone is a good example. Your fingers are the input and the screen is the output. Searching for a word online is processing: the computer takes your request and returns pages. Saving a photo is storage.",
    ),
    note(
      "Phones, tablets and laptops are all computers. They differ in size and in how you control them, not in what they do.",
      "info",
    ),
    h("Hardware: the parts you can touch"),
    p("Hardware is every physical part of a computer, including the parts inside the case."),
    ul(
      "Monitor or screen: shows what the computer is doing.",
      "Keyboard and mouse: let you give instructions.",
      "Processor (CPU): does the calculations.",
      "Memory (RAM): holds what you are working on right now.",
      "Storage (hard disk or SSD): keeps your files when the computer is switched off.",
    ),
    h("Software: the instructions"),
    p(
      "Software is the set of programs that tell the hardware what to do. Without software, the hardware is just a box that does nothing.",
    ),
    ul(
      "The operating system, such as Windows, Android or macOS, manages the whole computer.",
      "Applications, such as a web browser or a word processor, help you do tasks.",
    ),
    h("Starting and shutting down safely"),
    p(
      "Press the power button once and wait for the sign-in screen. Enter your password if you are asked, and avoid pressing buttons again and again while the computer loads. To shut down properly:",
    ),
    ol(
      "Save your work and close your programs.",
      "Open the Start menu or the power menu.",
      "Choose Shut down and wait for the screen to go dark.",
    ),
    note(
      "Holding the power button to switch off should be a last resort. It can damage files that were still being saved.",
      "warning",
    ),
    h("Files and folders"),
    p(
      "A file is one item you save, such as a document, a photo or a song. A folder is a container that groups files, like a paper folder in a cabinet. A few habits make life easier:",
    ),
    ul(
      "Give files clear names, such as Cv-Amina-2026 instead of Document1.",
      "Keep related files in one folder.",
      "Back up important files on a second device or a trusted online drive.",
    ),
    h("Keeping your computer healthy"),
    ul(
      "Keep your programs and your operating system up to date.",
      "Do not open files or links from people you do not know.",
      "Use a password that is long and different from your other passwords.",
    ),
  ],
  "create-email-account": [
    p(
      "An email address is like a postal address for messages. Many services offer free accounts, and most applications for jobs, internships and courses now ask for one. This guide shows how to choose an address, keep the account safe, and write a message that is easy to read.",
    ),
    h("Choose a professional address"),
    ul(
      "Use your real name, for example amina.uwase.",
      "Avoid nicknames or numbers that look unprofessional when you apply for a job or an internship.",
    ),
    h("Protect your account"),
    ul(
      "Use a long password that you do not use anywhere else.",
      "Turn on two-step verification if the service offers it.",
      "Never share your password, even with someone who says they are from the service.",
    ),
    h("Write an email that is easy to read"),
    p("A good email can be read in thirty seconds. Follow this order:"),
    ol(
      "Subject: say what the email is about, for example Internship application: Amina Uwase.",
      "Greeting: Dear Mr Habimana, or Hello Ms Uwase,",
      "Body: one request per email, in short paragraphs.",
      "Closing: thank the reader and add your full name and phone number.",
    ),
    p("Here is an example. The names are made up."),
    code(
      "Subject: Internship application: Amina Uwase\n\nDear Mr Habimana,\n\nI am writing to apply for the internship you advertised. My CV is attached.\n\nThank you for your time.\n\nAmina Uwase\n+250 000 000 000",
    ),
    h("Attachments"),
    p(
      "Mention the attachment in your message and give the file a clear name, such as Amina-Uwase-CV.pdf. A file called Document1 tells the reader nothing.",
    ),
    note(
      "Read your email once more before you press send. Check the address, the subject and the attachment.",
      "tip",
    ),
    h("Replying and forwarding politely"),
    ul(
      "Reply within a day or two when you can, even if only to say you have seen the message.",
      "Use Reply to answer one person. Use Reply all only when everyone needs to see your answer.",
      "Before you forward a message, check that it does not contain private details the next person should not see.",
    ),
    h("Common mistakes to avoid"),
    ul(
      "Writing everything in capital letters, which looks like shouting.",
      "Leaving the subject empty, so the message may be ignored.",
      "Sending an attachment you forgot to add. Look for the paperclip icon before you send.",
    ),
  ],
  "spot-online-scams": [
    p(
      "Most online scams work in the same way: they try to rush you or to get a secret from you. Scammers pretend to be a bank, a mobile money service, an employer or even a friend. What they want is your money or your passwords. Knowing the warning signs is the best protection.",
    ),
    h("Warning signs of a scam"),
    ul(
      "A message says you won a prize that you never entered.",
      "Someone asks for your PIN, your password or a verification code.",
      "You are told to act immediately or lose your account.",
      "The sender asks you to pay a fee to receive a job or an internship.",
    ),
    note(
      "Real organisations never ask for your PIN or password. If you are in doubt, stop, and contact them using a phone number you already trust, not one from the message.",
      "warning",
    ),
    h("Four questions to ask about any website"),
    ol(
      "Who wrote it, and can you find their name or organisation?",
      "When was it written or updated?",
      "Do other trusted sources say the same thing?",
      "Is it trying to sell you something or to make you feel rushed?",
    ),
    p(
      "A page that looks professional is not automatically true. For anything important, compare at least two sources.",
    ),
    h("Search in a way that finds better answers"),
    p(
      "Type a few specific words into a search engine rather than a long sentence. If the first search does not help, try different words.",
    ),
    h("If you think you have been caught"),
    ul(
      "Stop replying to the message.",
      "Change the password of any account where you used the same password.",
      "Tell someone you trust, and contact the real organisation through a number you already know.",
    ),
    h("Protecting your accounts in advance"),
    ul(
      "Use a different password for each important account, such as your email.",
      "Turn on two-step verification where it is offered.",
      "Keep your phone and your programs up to date.",
    ),
  ],
  "how-websites-work": [
    p(
      "When you type an address such as example.com, your browser asks a computer called a server for the page. The server sends back files, and the browser reads them and draws the page on your screen. This request and answer happens every time you open or refresh a page.",
    ),
    h("Three languages, three jobs"),
    ul(
      "HTML describes the content and structure of a page.",
      "CSS describes how it looks: colours, fonts and layout.",
      "JavaScript makes the page react when you click, type or scroll.",
    ),
    note(
      "You do not need any special program to start. A plain text editor and a web browser are enough.",
      "tip",
    ),
    h("Your first page"),
    p(
      "HTML uses tags in angle brackets. Most tags come in pairs: an opening tag and a closing tag with a slash. Everything between them belongs to that element.",
    ),
    code(
      '<!DOCTYPE html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8">\n    <title>My first page</title>\n  </head>\n  <body>\n    <h1>Hello, Kigali</h1>\n    <p>This is my first web page.</p>\n  </body>\n</html>',
      "html",
    ),
    p(
      "Save this text in a file called index.html and open it in your browser. The head holds information about the page, such as the title in the browser tab. The body holds what visitors see.",
    ),
    h("What to learn next"),
    p(
      "Once a page opens, the next steps are to add headings, paragraphs, links and images in HTML, then to style them with CSS, and finally to add a small interaction with JavaScript. The course below follows exactly that order and ends with an assignment where you build your own first page.",
    ),
    h("Mistakes almost every beginner makes"),
    ul(
      "Saving the file as index.html.txt. Choose All files when you save, and check that the name ends in .html.",
      "Forgetting a closing tag. If part of the page looks wrong, check that every opening tag has its pair.",
      "Editing the file but not refreshing the browser. Save, then reload the page to see the change.",
    ),
  ],
  "spreadsheet-formulas": [
    p(
      "A spreadsheet is a grid of cells. Its real strength is that it can do the calculation for you and keep the answer up to date. That is what a formula is for.",
    ),
    h("The one rule"),
    p(
      "A formula always starts with an equals sign. Instead of typing numbers into a formula, point to the cells, so the answer changes by itself when a number changes.",
    ),
    h("Four formulas to start with"),
    code(
      "=B2+B3             adds two cells\n=SUM(B2:B10)       adds every cell from B2 to B10\n=AVERAGE(B2:B10)   the average of those cells\n=B2*C2             multiplies price by quantity",
    ),
    h("A small shop example"),
    p(
      "Suppose a small shop lists its prices in column B and the quantities sold in column C. In D2 you can write =B2*C2 to get the total for that line. Drag the small square at the corner of the cell down to copy the formula to the other rows. At the bottom of column D, =SUM(D2:D10) gives the day's total.",
    ),
    note(
      "If you see ##### in a cell, the column is too narrow to show the number. Widen the column.",
      "tip",
    ),
    h("Habits that prevent mistakes"),
    ul(
      "Keep one kind of information in each column, with a clear heading on top.",
      "Check one result by hand to make sure the formula does what you expect.",
      "Save the file before you try something new.",
    ),
    h("How a cell gets its name"),
    p(
      "Each cell is named by its column letter and its row number. B2 is the cell where column B meets row 2. A range such as B2:B10 means every cell from B2 down to B10. When you write these names in a formula, the spreadsheet reads the current value in each cell.",
    ),
    h("Why copying a formula saves time"),
    p(
      "When you copy a formula down a column, the spreadsheet adjusts the cell names for each row. The formula =B2*C2 becomes =B3*C3 on the next row, so you write it once and fill the whole column.",
    ),
  ],
};

export function guideBody(slug: string): ContentBlock[] {
  return GUIDE_BODIES[slug] ?? [];
}

/** Words in the visible text (code samples are not read aloud, so they are not counted). */
export function guideWords(slug: string): number {
  const text = guideBody(slug).flatMap((b) => {
    switch (b.type) {
      case "list":
        return b.items;
      case "heading":
      case "paragraph":
      case "note":
        return [b.text];
      case "code":
        return [];
    }
  });
  return text.join(" ").split(/\s+/).filter(Boolean).length;
}

/** Whole minutes at about 200 words a minute, never less than one. */
export function readingMinutesFor(slug: string): number {
  return Math.max(1, Math.round(guideWords(slug) / 200));
}
