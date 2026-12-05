// The course material. Each lesson is a list of blocks plus a short quiz.
// Blocks: ['p', text] ['h', heading] ['ul', [items]] ['code', text] ['tip', text] ['warn', text] ['fig', svg, caption]
//         ['board', {fen, arrows, marks, flip}, caption]  ['puzzle', {fen, ans:[uci...], why, hint}]
// Quiz: [question, [options], index of the right one, why]
import * as dg from './courses-dg.js';
import { START } from './chess.js';

const cyber = {
  id: 'cyber', title: 'Ethical hacking', tag: 'Cybersecurity', blurb: 'Learn how attacks work so you can stop them. Networks, Linux, passwords, the web, and where to practice legally.', accent: 'lock',
  lessons: [
    { id: 'rules', title: 'The rules: permission first', mins: 6, blocks: [
      ['p', 'Ethical hacking means finding weaknesses in a system so they can be fixed, with the owner\'s permission. The skills are the same ones criminals use. Permission is the entire difference. In the US, getting into a system without it is a federal crime under the Computer Fraud and Abuse Act, even if you only looked around.'],
      ['fig', dg.flow([['Get permission', 'In writing, from the owner', 1], ['Agree the scope', 'What you may touch'], ['Test', 'Inside the scope only'], ['Report', 'Plain words, with proof'], ['Help fix', 'Then check it worked']], 'The ethical hacking workflow'), 'Every job starts with the first box, not the third.'],
      ['h', 'Three habits that keep you safe'],
      ['ul', ['Only test things you own or have written permission to test: your own laptop, a virtual machine you built, or a site that exists to be attacked, like picoCTF, TryHackMe, PortSwigger\'s Web Security Academy or OWASP Juice Shop.', 'Stay inside the scope. If a program lists three domains, the fourth is off limits even if it looks broken.', 'Report what you find. Never keep, copy or show other people\'s data.']],
      ['tip', 'If you find a real bug on a real site, look for a security.txt file or a "responsible disclosure" page and report it there. Some companies run bug bounties that pay for exactly this. Read their rules before you touch anything.'],
    ], quiz: [
      ['What makes hacking "ethical"?', ['It uses different tools', 'The owner gave permission', 'It never changes anything', 'Nobody finds out'], 1, 'The skills and tools are the same. Permission and staying in scope are the difference.'],
      ['You spot a possible login bug on a website nobody asked you to test. What is the best move?', ['Try it to prove it works', 'Post it online', 'Report it to the owner without exploiting it', 'Tell your friends'], 2, 'Report it through their disclosure page or email. Trying it is already crossing the line.'],
    ] },
    { id: 'cia', title: 'What are we protecting?', mins: 5, blocks: [
      ['p', 'Every attack breaks one of three things. Security people call them the CIA triad, and it is the first question to ask about any system: which of these matters most here?'],
      ['fig', dg.triangle([['Confidentiality', 'Only the right people can read it'], ['Integrity', 'It has not been changed behind your back'], ['Availability', 'It works when you need it']], 'Data and services', 'The CIA triad'), 'Defenders balance all three.'],
      ['ul', ['Confidentiality breach: leaked passwords, stolen photos, someone reading your messages.', 'Integrity breach: an attacker changes a grade, a bank balance or a software update.', 'Availability breach: a flood of traffic knocks a site offline, or ransomware locks your files.']],
      ['p', 'They pull against each other. A vault nobody can open is perfectly confidential and completely useless. Good security is picking the right balance for the job.'],
      ['h', 'Threat modeling in four questions'],
      ['ul', ['What am I protecting?', 'Who might attack it, and why?', 'How could they get in?', 'What will I do about it?']],
    ], quiz: [
      ['Ransomware that locks your files mostly attacks...', ['Confidentiality', 'Integrity', 'Availability', 'Nothing'], 2, 'You can no longer use your own data, so availability is what breaks.'],
      ['Someone quietly changes a grade in a school database. Which part of the triad is that?', ['Confidentiality', 'Integrity', 'Availability'], 1, 'Data was changed without permission: integrity.'],
      ['Reading someone else\'s private messages breaks...', ['Confidentiality', 'Integrity', 'Availability'], 0, 'The wrong person can read what should be private.'],
    ] },
    { id: 'net', title: 'How the internet works', mins: 8, blocks: [
      ['p', 'To find a hole you need to know the road. When you open a website, three things happen in order: DNS turns the name into an address, TCP opens a reliable connection, and HTTP carries your request.'],
      ['fig', dg.flow([['Your browser', 'Asks for example.com'], ['DNS', 'Name becomes an IP address'], ['Your router', 'Sends it out to the internet'], ['Web server', 'Sends the page back', 1]], 'The path of a web request'), 'DNS is the internet\'s phone book.'],
      ['fig', dg.seq(['Browser', 'Server'], [['Browser', 'Server', 'SYN: can we talk?'], ['Server', 'Browser', 'SYN-ACK: yes, can you hear me?'], ['Browser', 'Server', 'ACK: yes. Connection open.'], ['Browser', 'Server', 'GET /index.html', 0], ['Server', 'Browser', '200 OK, and the page', 1]], 'TCP handshake then HTTP request'), 'The TCP three-way handshake, then a request and a reply.'],
      ['h', 'Addresses and ports'],
      ['p', 'An IP address is the building. A port is the door number. Web pages use port 80 (HTTP) or 443 (HTTPS), SSH uses 22, DNS uses 53. Services listening on open ports are what attackers look for, which is why a defender\'s first job is closing doors nobody needs.'],
      ['code', 'ip addr                 # your own IP address\nping -c 3 example.com   # is it reachable?\nnslookup example.com    # what is its address?'],
      ['warn', 'Scanning networks you do not own is illegal. Use a scanner like nmap only on your own home network or a lab machine you built. Check your own address range with ip addr first.'],
    ], quiz: [
      ['What does DNS do?', ['Encrypts traffic', 'Turns a name into an IP address', 'Blocks viruses', 'Speeds up your wifi'], 1, 'Names are for people. Computers need numbers.'],
      ['Which port does HTTPS normally use?', ['22', '53', '80', '443'], 3, '443. Port 80 is plain HTTP.'],
      ['Why does TCP do a handshake first?', ['To check both sides can send and receive before data flows', 'To encrypt the page', 'To find the DNS server'], 0, 'Both sides confirm they can hear each other.'],
    ] },
    { id: 'linux', title: 'The Linux command line', mins: 8, blocks: [
      ['p', 'Almost every security tool runs on Linux, and you are already on Ubuntu. These nine commands cover most of what you will do on day one.'],
      ['code', 'pwd                          # where am I?\nls -la                       # list everything, with permissions\ncd ~/Documents               # move around\ncat notes.txt                # print a file\ngrep -i "error" log.txt      # lines that contain a word\ncat log.txt | grep error | wc -l   # pipe: count them\nchmod 754 report.txt         # who can read, write, run\nsudo apt update              # one command as administrator\nman grep                     # the manual for any command'],
      ['p', 'The pipe (|) is the idea to remember. It feeds one command\'s output into the next, so small tools combine into big ones.'],
      ['fig', dg.permBits(), 'Permissions are three numbers added from 4, 2 and 1.'],
      ['link', '#courses/cyber/terminal', 'Practice in the terminal: 14 missions'],
      ['tip', 'OverTheWire\'s Bandit game teaches all of this by making you log into a practice server and hunt for hidden passwords with these commands. It is free, legal and built for beginners: overthewire.org/wargames/bandit.'],
    ], quiz: [
      ['chmod 754 gives the group which rights?', ['Read, write, run', 'Read and run', 'Read only', 'None'], 1, 'The middle number is 5 = 4 + 1: read and run, no write.'],
      ['What does the | symbol do?', ['Deletes a file', 'Sends one command\'s output into another', 'Runs as administrator'], 1, 'It is called a pipe.'],
      ['Which command shows lines containing a word?', ['cat', 'chmod', 'grep', 'pwd'], 2, 'grep searches text.'],
    ] },
    { id: 'passwords', title: 'Passwords and hashing', mins: 7, blocks: [
      ['p', 'A well-built website never stores your password. It stores a hash, a one-way scramble. The same input always gives the same hash, but nobody can run it backwards. At login, the site hashes what you typed and compares the two.'],
      ['fig', dg.flow([['Password', 'hunter2'], ['Add a salt', 'Random extra bytes'], ['Hash function', 'bcrypt, scrypt or Argon2', 1], ['Stored hash', 'All the database keeps']], 'How a password is stored'), 'If the database leaks, attackers get hashes, not passwords.'],
      ['p', 'The salt is a random value mixed in first. It means two people with the same password get different hashes, and it ruins precomputed lookup tables.'],
      ['h', 'Length beats cleverness'],
      ['ul', ['A random 8-character password from about 95 keyboard symbols has roughly 6.6 quadrillion possibilities.', 'Four random words from a 7,776-word list have about 3.7 quadrillion, and six words have about 2 x 10^23. They are much easier to remember.', 'Use a password manager so every site has a different password, and turn on two-factor login with an authenticator app, which beats text messages.']],
      ['code', 'echo -n "hunter2" | sha256sum\necho -n "hunter3" | sha256sum   # change one letter, the whole hash changes'],
      ['tip', 'SHA-256 alone is too fast to protect passwords. Real systems use deliberately slow hashes like bcrypt or Argon2, so guessing millions of passwords takes far too long.'],
    ], quiz: [
      ['Why does a site store a hash instead of your password?', ['It takes less space', 'If the database leaks, the passwords are not right there', 'Hashes are encrypted twice'], 1, 'A leak is still bad, but attackers have to work to turn hashes back into passwords.'],
      ['What does a salt do?', ['Makes identical passwords hash differently', 'Makes hashing faster', 'Encrypts the hash'], 0, 'It stops attackers reusing one precomputed table against everyone.'],
      ['Which password is strongest?', ['P@ssw0rd!', 'Liam2008', 'plum-tractor-orbit-vivid-lamp', 'qwerty123'], 2, 'Five random words are long and unpredictable. The others appear in every guess list.'],
    ] },
    { id: 'web', title: 'Web vulnerabilities', mins: 10, blocks: [
      ['p', 'Most real breaches start on the web. Three classics from the OWASP Top 10 list are worth understanding properly, because the fixes are simple once you see the problem.'],
      ['h', 'SQL injection'],
      ['p', 'Apps ask databases questions in a language called SQL. If the app builds the question by gluing in whatever you typed, you can change the question itself.'],
      ['fig', dg.seq(['Browser', 'Web app', 'Database'], [['Browser', 'Web app', 'username:  admin\' --'], ['Web app', 'Database', 'SELECT * FROM users WHERE name = \'admin\' --\' AND ...', 0], ['Database', 'Web app', 'Row for admin. The password check was commented out.', 1], ['Web app', 'Browser', 'Logged in as admin']], 'A SQL injection'), 'The -- turns the rest of the query into a comment.'],
      ['code', '// Dangerous: what you typed becomes part of the code\nquery = "SELECT * FROM users WHERE name = \'" + name + "\'"\n\n// Safe: the database treats it as data only\nquery = "SELECT * FROM users WHERE name = ?"\nrun(query, [name])'],
      ['h', 'Cross-site scripting (XSS)'],
      ['p', 'A site shows user input without cleaning it, so an attacker\'s script runs inside other visitors\' browsers and can steal sessions or rewrite the page. The fixes are to escape output (turn < into &lt;) and to send a Content-Security-Policy header. Brain\'s own server sends one that blocks inline scripts.'],
      ['h', 'Broken access control'],
      ['p', 'If /invoice?id=1042 works, what happens when you change it to 1043? If you see someone else\'s invoice, the server forgot to check who owns it. This is currently the most common web flaw of all.'],
      ['tip', 'PortSwigger\'s Web Security Academy has free interactive labs for all three, and OWASP Juice Shop is an intentionally broken shop you run on your own machine. That is the legal way to practice.'],
    ], quiz: [
      ['What is the best defense against SQL injection?', ['Hiding the login page', 'Parameterized queries', 'Longer passwords'], 1, 'They keep your input as data so it can never become code.'],
      ['XSS makes a script run in...', ['The database', 'The attacker\'s computer', 'Another visitor\'s browser'], 2, 'That is what makes it dangerous: it runs as the victim, on the real site.'],
      ['Changing id=1042 to id=1043 in a URL shows another customer\'s data. What went wrong?', ['SQL injection', 'Broken access control', 'A weak password'], 1, 'The server never checked that the logged-in user owns that record.'],
    ] },
    { id: 'crypto', title: 'Encryption and HTTPS', mins: 8, blocks: [
      ['p', 'Encryption scrambles data so only someone with the key can read it. There are two families.'],
      ['ul', ['Symmetric: one key locks and unlocks. It is fast. AES is the standard.', 'Asymmetric: a public key locks and a private key unlocks. It is slower, but it solves the hard problem of sharing a secret with someone you have never met over a network anyone can watch. RSA and elliptic curves are the usual kinds.']],
      ['p', 'HTTPS uses both. The slow asymmetric step agrees on a key, then the fast symmetric kind protects the actual page.'],
      ['fig', dg.seq(['Browser', 'Website'], [['Browser', 'Website', 'Hello. Here is what I support.'], ['Website', 'Browser', 'My certificate, proving I am example.com'], ['Browser', 'Website', 'Agree a shared key', 1], ['Website', 'Browser', 'Everything is now encrypted with that key', 0]], 'The TLS handshake'), 'The certificate is signed by an authority your browser already trusts.'],
      ['h', 'Try a Caesar cipher'],
      ['p', 'The oldest cipher shifts each letter along the alphabet. With a shift of 3, HELLO becomes KHOOR.'],
      ['code', 'echo "HELLO" | tr \'A-Z\' \'D-ZA-C\'     # KHOOR'],
      ['p', 'It is trivial to break because there are only 25 shifts to try. Modern keys have 2^128 or more possibilities, which is why guessing them is hopeless.'],
      ['link', '#courses/cyber/toolbox', 'Open the toolbox: Caesar cipher, base64, hashing and a password tester'],
      ['warn', 'Never invent your own encryption for anything real. Use well-tested libraries. Clever homemade schemes get broken.'],
    ], quiz: [
      ['Which problem do public keys solve?', ['Speed', 'Sharing a secret with a stranger over an open network', 'Storing passwords'], 1, 'You can publish the locking key to everyone and keep the unlocking key secret.'],
      ['The padlock in your browser means...', ['The site is trustworthy', 'The connection is encrypted and the site\'s name checked', 'The site has no viruses'], 1, 'Phishing sites can have padlocks too. It proves the pipe is private, not that the owner is honest.'],
      ['Why is a Caesar cipher weak?', ['Only 25 possible keys', 'It uses numbers', 'It needs a computer'], 0, 'You can try every key in seconds, even by hand.'],
    ] },
    { id: 'people', title: 'People, phishing and where to practice', mins: 9, blocks: [
      ['p', 'Most successful attacks do not break clever code. They trick a person. That is called social engineering, and phishing (fake emails and texts) is the most common kind.'],
      ['fig', dg.flow([['Bait', 'An urgent email or text'], ['Click', 'Link to a fake login page'], ['Login', 'You type your password', 1], ['Takeover', 'They sign in to the real one']], 'How a phishing attack works'), 'Each step is a chance to stop.'],
      ['h', 'How to spot it'],
      ['ul', ['Urgency or fear: "your account will be closed in 24 hours".', 'A sender or link that almost matches (paypa1.com).', 'A link whose real address, seen when you hover or long-press, differs from its text.', 'An unexpected attachment.', 'Anyone asking for a code that was just texted to you. Nobody legitimate does.']],
      ['p', 'Your best defenses are a password manager, which will not fill a password on a fake domain, and an authenticator app or passkey for two-factor login.'],
      ['h', 'Where to practice (free and legal)'],
      ['ul', ['picoCTF: made by Carnegie Mellon for students, with puzzles at every level.', 'OverTheWire Bandit: the best first Linux game.', 'TryHackMe: guided rooms that teach one idea at a time.', 'PortSwigger Web Security Academy: web flaws, with labs.', 'CyberPatriot and the National Cyber League: team and individual competitions for students.']],
      ['h', 'A simple roadmap'],
      ['ul', ['Get comfortable with Linux and networking (lessons 3 and 4).', 'Do one CTF challenge a week.', 'Work through the web labs.', 'Build a home lab: a virtual machine you are allowed to break.', 'CompTIA Security+ is a common first certification for security jobs when you are ready.']],
    ], quiz: [
      ['Which is the best sign of a phishing message?', ['It has a logo', 'Urgent threat plus a link that does not match', 'It is sent in the morning'], 1, 'Pressure and mismatched links are the classic pair.'],
      ['What helps most against handing your password to a fake site?', ['A password manager that checks the domain', 'A longer password', 'Private browsing'], 0, 'It will not fill in on a site that is not the real one.'],
      ['Which of these is a legal place to practice hacking?', ['picoCTF', 'The school wifi', 'A classmate\'s account', 'A random company\'s website'], 0, 'Only systems built to be attacked, or ones you own, or ones you have written permission for.'],
    ] },
  ],
};

const car = {
  id: 'car', title: 'Working on a car', tag: 'Auto repair', blurb: 'Safe habits, how the main systems work and how to do the jobs you will actually do: oil, brakes, tires, battery and warning lights.', accent: 'wheel',
  lessons: [
    { id: 'safety', title: 'Safety and your first toolkit', mins: 7, blocks: [
      ['warn', 'A car can kill you by falling on you. Jacks lift. Jack stands hold. Never put any part of your body under a car that is held up only by a jack.'],
      ['fig', dg.steps([['Park on flat, hard ground', 'Not grass, not a slope'], ['Parking brake on, chocks behind the wheels that stay down'], ['Loosen the lug nuts a little before lifting', 'The tire on the ground stops the wheel spinning'], ['Lift at the jack points in the owner\'s manual'], ['Set jack stands under strong frame points, then lower onto them'], ['Shove the car firmly. It should not wobble.', 'Only then go under']], 'Raising a car safely'), 'Do these in order, every time.'],
      ['h', 'A starter toolkit'],
      ['ul', ['Socket set with ratchet and extension (metric, about 8 to 19 mm)', 'Torque wrench: tight enough is not a number', 'Floor jack, two jack stands, wheel chocks', 'Combination wrenches, screwdrivers, pliers', 'Drain pan, funnel and an oil filter wrench', 'An OBD-II scanner (around $20) and a multimeter', 'Safety glasses and gloves']],
      ['p', 'Get the owner\'s manual, or the service manual, before anything else. It has your car\'s fluid types, torque numbers and jack points.'],
    ], quiz: [
      ['What holds the car while you are under it?', ['A floor jack', 'Jack stands', 'The parking brake'], 1, 'Jacks can fail or slip. Stands are built to hold.'],
      ['Where do you find the right torque for a bolt?', ['Guess by feel', 'The owner\'s or service manual', 'It is always 100 ft-lb'], 1, 'Every bolt has its own number.'],
      ['Why loosen lug nuts before lifting the car?', ['The tire on the ground stops the wheel spinning', 'It looks better', 'It is quicker'], 0, 'Once the wheel is in the air you cannot get leverage.'],
    ] },
    { id: 'engine', title: 'How an engine works', mins: 8, blocks: [
      ['p', 'A gasoline engine is an air pump that burns fuel. Each cylinder repeats four strokes, over and over, thousands of times a minute.'],
      ['fig', dg.fourStroke(), 'Suck, squeeze, bang, blow.'],
      ['h', 'What supports it'],
      ['ul', ['Fuel system: tank, pump and injectors deliver the right amount.', 'Ignition: coils and spark plugs light the mixture at the right instant.', 'Oil: a thin film that stops metal grinding on metal.', 'Cooling: carries away the heat the engine does not turn into motion.', 'Exhaust: the catalytic converter cleans the gas before it leaves.', 'Timing belt or chain: keeps the valves and pistons in step.']],
      ['tip', 'On many engines a snapped timing belt lets the valves smash into the pistons. It is one of the most expensive "I forgot" repairs, so replace it at the interval in your manual.'],
      ['p', 'Electric cars swap all of this for a battery and motor, but tires, brakes, suspension and 12-volt electrics are the same, so most of this course still applies.'],
    ], quiz: [
      ['Which stroke makes the power?', ['Intake', 'Compression', 'Power', 'Exhaust'], 2, 'The spark ignites the squeezed mixture and the blast pushes the piston down.'],
      ['What is the spark plug for?', ['Cooling', 'Lighting the compressed fuel and air', 'Cleaning the exhaust'], 1, 'It fires at exactly the right moment.'],
      ['Which order is right?', ['Power, intake, exhaust, compression', 'Intake, compression, power, exhaust', 'Exhaust, power, compression, intake'], 1, 'Suck, squeeze, bang, blow.'],
    ] },
    { id: 'oil', title: 'Oil and other fluids', mins: 8, blocks: [
      ['p', 'Changing oil is the classic first job and the best way to learn where things are.'],
      ['h', 'Read the label'],
      ['p', 'In 5W-30, the first number is how easily the oil flows when cold (lower is thinner, and the W stands for winter). The second is its thickness at running temperature. Use whatever your manual says.'],
      ['fig', dg.steps([['Run the engine for two minutes, then switch it off', 'Warm oil drains better'], ['Raise and support the car safely', 'See the safety lesson'], ['Put the pan under the drain plug and undo it'], ['Let it drain for five minutes or more'], ['Fit a new washer and refit the plug, torqued to spec'], ['Change the filter: wet the new gasket with oil', 'Tighten as the filter\'s instructions say'], ['Lower the car and add the correct amount of new oil'], ['Run it for 30 seconds, look for leaks, recheck the dipstick']], 'An oil change'), 'Eight steps. Rushing the plug torque is the usual mistake.'],
      ['h', 'The other fluids'],
      ['ul', ['Coolant: usually a 50/50 mix, in the type your car specifies.', 'Brake fluid: absorbs water over time, so it gets replaced.', 'Transmission fluid: check the manual, some are sealed.', 'Washer fluid: the easiest one to forget.']],
      ['tip', 'Take used oil to an auto parts store. Most accept it for free. Never pour it down a drain or onto the ground.'],
    ], quiz: [
      ['In 5W-30, what does the 5W describe?', ['How thick it is when hot', 'How easily it flows when cold', 'How much to add'], 1, 'The lower the number before the W, the thinner it is in the cold.'],
      ['Why run the engine briefly before draining?', ['Warm oil flows out more completely', 'To clean the filter', 'To check the battery'], 0, 'Warm oil is thinner and carries more dirt out with it.'],
      ['Where should used oil go?', ['Down the drain', 'An auto parts store or recycling center', 'The garden'], 1, 'One liter can foul a huge amount of water.'],
    ] },
    { id: 'brakes', title: 'Brakes', mins: 8, blocks: [
      ['p', 'Brakes turn motion into heat. Your foot pushes fluid, and the fluid pushes pads against a spinning disc.'],
      ['fig', dg.flow([['Brake pedal', 'You push'], ['Master cylinder', 'Makes fluid pressure'], ['Brake lines', 'Carry it to each wheel'], ['Caliper', 'Squeezes the pads'], ['Pads on rotor', 'Friction slows the wheel', 1]], 'How a hydraulic brake works'), 'Pressed fluid cannot be squashed, so the pressure reaches every wheel.'],
      ['h', 'What worn brakes tell you'],
      ['ul', ['Squealing: the wear indicator is touching the rotor. Replace the pads soon.', 'Grinding: the pad is gone and metal is on metal. Stop driving and fix it.', 'Pulsing pedal: rotors may be warped.', 'Pulling to one side: a caliper may be sticking.', 'Spongy or sinking pedal: air or leaking fluid. Do not drive.']],
      ['warn', 'Brakes are the one job where a mistake can hurt other people. Do your first pad change with someone experienced or a service manual open, and always use the torque numbers.'],
      ['h', 'A pad swap in outline'],
      ['ul', ['Remove the wheel, then the caliper bolts.', 'Hang the caliper on a hook or wire. Never let it dangle from the brake hose.', 'Swap the pads and clean and lubricate the slide pins.', 'Squeeze the piston back in, refit, and torque the bolts.', 'Pump the pedal until it is firm before you move the car.']],
      ['p', 'Brake fluid soaks up water, so replace it every two to three years or as your manual says.'],
    ], quiz: [
      ['A grinding noise from the brakes usually means...', ['Pads are fine', 'The pad is worn through and metal is on metal', 'The tire pressure is low'], 1, 'Stop driving and replace them before the rotor is ruined.'],
      ['How do you hang a caliper while you work?', ['By the brake hose', 'On a hook or wire', 'Let it rest on the rotor'], 1, 'The hose can be damaged by the weight.'],
      ['Why press the pedal after a pad change?', ['To bring the pads back against the rotor', 'To warm the oil', 'To reset the radio'], 0, 'The piston was pushed back, so the first press does nothing.'],
    ] },
    { id: 'tires', title: 'Tires, wheels and suspension', mins: 7, blocks: [
      ['p', 'Four patches of rubber, each about the size of your hand, are all that connect the car to the road. They are worth five minutes a month.'],
      ['ul', ['Pressure: use the number on the sticker in the driver\'s door jamb, not the maximum printed on the tire. Check when cold.', 'Tread: put a penny in a groove with Lincoln\'s head pointing down. If you can see all of his head, the tread is below 2/32 of an inch and the tire is done.', 'Wear: wear on the edges means low pressure or alignment problems, in the middle means too much pressure.']],
      ['fig', dg.lugStar(), 'Tightening in a star seats the wheel flat.'],
      ['fig', dg.tireRotation(), 'Rotation evens out wear so all four tires last.'],
      ['h', 'Suspension warning signs'],
      ['ul', ['The car bounces more than once after a bump.', 'Clunks over potholes.', 'The car leans or dives hard in corners and under braking.', 'Tires wearing unevenly.']],
    ], quiz: [
      ['Where is the correct tire pressure listed?', ['On the tire sidewall', 'On a sticker in the driver\'s door jamb', 'On the key'], 1, 'The sidewall number is the tire\'s limit, not your car\'s setting.'],
      ['Why tighten lug nuts in a star pattern?', ['It is faster', 'The wheel seats evenly', 'It looks neat'], 1, 'Going round the edge can pull the wheel off-center.'],
      ['In the penny test you can see all of Lincoln\'s head. What now?', ['Tread is fine', 'Replace the tire', 'Rotate it'], 1, 'The tread is below 2/32 of an inch.'],
    ] },
    { id: 'electrics', title: 'Battery, charging and electrics', mins: 8, blocks: [
      ['p', 'The battery starts the car. Once it is running, the alternator makes the power and tops the battery back up.'],
      ['fig', dg.chargingCircuit(), 'Alternator in, battery as the buffer, everything else on the end.'],
      ['h', 'Read it with a multimeter'],
      ['ul', ['Set it to DC volts (20 V range), red probe on +, black on -.', 'Engine off: about 12.6 V is healthy. Below 12.4 V is weak, and about 12.0 V is flat.', 'Engine running: 13.7 to 14.7 V means the alternator is charging. Much lower or higher is a problem.']],
      ['h', 'Jump starting'],
      ['fig', dg.steps([['Park the cars close but not touching, both off'], ['Red clamp to the + terminal of the dead battery'], ['Other red clamp to the + terminal of the good battery'], ['Black clamp to the - terminal of the good battery'], ['Last black clamp to bare metal on the dead car, away from the battery', 'This is the step that avoids sparks near the battery'], ['Start the good car, wait a few minutes, then start the dead one'], ['Remove the clamps in exactly the reverse order']], 'Jump starting a car'), 'Positive, positive, negative, then ground.'],
    ], quiz: [
      ['A healthy resting battery reads about...', ['9 V', '12.6 V', '16 V'], 1, 'Below 12.4 V it is weak.'],
      ['With the engine running, what should the battery read?', ['13.7 to 14.7 V', 'Exactly 12 V', '20 V'], 0, 'That shows the alternator is charging.'],
      ['Where does the last clamp go when jump starting?', ['The dead battery\'s - terminal', 'Bare metal on the dead car, away from the battery', 'The good car\'s hood'], 1, 'Any spark happens away from battery gas.'],
    ] },
    { id: 'obd', title: 'Reading warning lights and codes', mins: 7, blocks: [
      ['p', 'Every car sold in the US since 1996 has an OBD-II port, usually under the dashboard. A $20 scanner or Bluetooth adapter reads the codes that switch on the check engine light.'],
      ['fig', dg.obdCode(), 'Five characters that tell you where to look.'],
      ['ul', ['A steady check engine light means get it scanned soon.', 'A flashing light means an active misfire. Slow down, avoid hard driving and get it fixed, because unburnt fuel can ruin the catalytic converter.', 'A loose gas cap can switch the light on. Tighten it and see if it clears.']],
      ['h', 'Diagnose, do not just replace parts'],
      ['p', 'A code points at a system, not a part. P0301 says cylinder 1 is misfiring, which could be the plug, the coil, an injector or a vacuum leak. Start with the cheapest and easiest test. Swapping the coil from cylinder 1 to cylinder 3 and seeing whether the code follows it is a classic way to prove which part is bad before you buy anything.'],
      ['tip', 'Write down the code, the date and what the car was doing. A log of those notes is more useful to a mechanic than anything you can say from memory.'],
    ], quiz: [
      ['In the code P0301, what does the first letter P mean?', ['Pressure', 'Powertrain', 'Parts'], 1, 'The engine and transmission. B is body, C is chassis and U is network.'],
      ['The check engine light is flashing. What should you do?', ['Ignore it', 'Avoid hard driving and get it fixed soon', 'Disconnect the battery'], 1, 'It means an active misfire that can damage the catalytic converter.'],
      ['Why swap a coil to another cylinder?', ['To see whether the code follows the part', 'To clean it', 'To reset the car'], 0, 'If the misfire moves, the coil is the culprit.'],
    ] },
    { id: 'cooling', title: 'Cooling system and a maintenance routine', mins: 8, blocks: [
      ['p', 'About two thirds of the energy in the fuel leaves as heat. Coolant carries it from the engine to the radiator, where air takes it away.'],
      ['fig', dg.coolingLoop(), 'The thermostat stays shut until the engine is warm, then lets coolant through.'],
      ['warn', 'Never open the radiator or coolant tank cap on a hot engine. The system is under pressure and the coolant can scald. If the temperature gauge climbs, turn the heater to maximum and pull over safely.'],
      ['h', 'A maintenance routine'],
      ['ul', ['Every month: tire pressure, oil level, coolant level, lights and washer fluid.', 'Every 5,000 to 10,000 miles: oil and filter, and rotate the tires.', 'Every 15,000 to 30,000 miles: engine and cabin air filters, and a brake inspection.', 'Every two to three years: brake fluid.', 'At roughly 5 years or 100,000 miles: coolant, spark plugs and, if it has one, the timing belt. Check your own manual, because these intervals vary a lot.']],
      ['h', 'Where to keep learning'],
      ['ul', ['Your car\'s factory service manual, or a Haynes or Chilton manual.', 'Video channels such as ChrisFix for step-by-step repairs and Engineering Explained for how things work.', 'A community college auto shop class, or a local car club.', 'Many auto parts stores will lend you specialty tools for free against a deposit.']],
    ], quiz: [
      ['When should you open the coolant cap?', ['When the engine is hot', 'Only when it is cool', 'While driving'], 1, 'Hot coolant is under pressure and can scald you.'],
      ['What does the thermostat do?', ['Pumps coolant', 'Opens when the engine is warm to let coolant flow to the radiator', 'Cleans coolant'], 1, 'It helps the engine warm up fast and then keeps it at the right heat.'],
      ['The temperature gauge is climbing. What helps?', ['Turn the heater to maximum and pull over', 'Rev the engine', 'Open the cap'], 0, 'The heater core acts as a second small radiator.'],
    ] },
  ],
};

const chess = {
  id: 'chess', title: 'Chess', tag: 'Strategy', blurb: 'Tactics, checkmates, endgames and strategy, with real positions to solve and a bot to play. Every diagram is a live board.', accent: 'knight', play: true,
  lessons: [
    { id: 'basics', title: 'Pieces, values and special moves', mins: 6, blocks: [
      ['p', 'You know how the pieces move. What helps you decide is what they are worth. Count points before you trade.'],
      ['board', { fen: START, marks: [] }, 'Pawn 1, knight 3, bishop 3, rook 5, queen 9. The king cannot be traded and is worth the game.'],
      ['p', 'Knights are the odd ones out: they jump, so they work well in crowded positions. This one in the middle of the board has eight squares to go to.'],
      ['board', { fen: '8/8/8/8/3N4/8/8/8 w - - 0 1', arrows: [['d4', 'b3'], ['d4', 'b5'], ['d4', 'c2'], ['d4', 'c6'], ['d4', 'e2'], ['d4', 'e6'], ['d4', 'f3'], ['d4', 'f5']] }, 'A knight in the center controls eight squares. In the corner it controls two.'],
      ['h', 'The three special moves'],
      ['ul', ['Castling: the king moves two squares toward a rook, and the rook hops over. Neither piece can have moved before, the squares between must be empty, and the king cannot be in check or pass through an attacked square.', 'En passant: if a pawn jumps two squares and lands beside your pawn, you may capture it as if it had moved one, but only on the very next move.', 'Promotion: a pawn that reaches the last rank becomes a queen, rook, bishop or knight. Almost always a queen.']],
      ['board', { fen: 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', arrows: [['e1', 'g1'], ['e1', 'c1']] }, 'White can castle either side here.'],
      ['puzzle', { fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', ans: ['e5d6'], prompt: 'Black has just played d7-d5, jumping past your pawn. Capture it en passant.', why: 'The pawn captures to d6, the square it passed over, and the d5 pawn disappears.' }],
    ], quiz: [
      ['A rook is worth how many pawns?', ['3', '5', '9'], 1, 'Pawn 1, knight 3, bishop 3, rook 5, queen 9.'],
      ['Which is NOT needed to castle?', ['The king and rook have not moved', 'The squares between are empty', 'The queen has moved', 'The king is not in check'], 2, 'The queen has nothing to do with it.'],
      ['When can you capture en passant?', ['Any time', 'Only on the move right after the pawn jumps two squares', 'Only with a queen'], 1, 'Miss the moment and the chance is gone.'],
    ] },
    { id: 'opening', title: 'Opening principles', mins: 6, blocks: [
      ['p', 'You do not need to memorize lines. Follow five ideas and you will reach a good position against almost anyone at your level.'],
      ['ul', ['Fight for the center (e4, d4, e5, d5) with pawns, and then with pieces.', 'Develop knights and bishops quickly. Knights before bishops is a decent habit.', 'Castle early. It tucks the king away and connects your rooks.', 'Do not move the same piece twice without a reason.', 'Keep the queen at home. Bringing her out early gives your opponent free moves chasing her.']],
      ['board', { fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3', marks: ['e4', 'e5', 'd4', 'd5'], arrows: [['f1', 'c4'], ['g1', 'f3']] }, 'The Italian Game: White has a central pawn, a knight and a bishop out, and is one move from castling.'],
      ['p', 'Notice what White did not do: no queen moves, no edge pawns, no moving the same piece twice. The opening is just a quick, sensible setup.'],
      ['tip', 'Pick one opening as White (the Italian Game or the London System are easy to learn) and one defense against 1.e4 and 1.d4. A small repertoire you understand beats a big one you half remember.'],
    ], quiz: [
      ['Why castle early?', ['It protects the king and brings the rook into the game', 'It wins a pawn', 'It attacks the center'], 0, 'Two jobs in one move.'],
      ['Which is a good opening habit?', ['Move the queen out early', 'Move the same knight three times', 'Develop knights and bishops'], 2, 'More pieces in play means more options.'],
    ] },
    { id: 'tactics1', title: 'Forks, pins and skewers', mins: 8, blocks: [
      ['p', 'Most games below master level are decided by tactics: short sequences that win material by force. Three patterns cover a huge number of them.'],
      ['ul', ['Fork: one piece attacks two (or more) things at once. Knights are the best at it.', 'Pin: a piece cannot move because something more valuable stands behind it on the same line.', 'Skewer: the same idea in reverse. The valuable piece has to move, and you take what is behind it.']],
      ['board', { fen: '4k3/8/8/4n3/3P4/8/8/4R1K1 w - - 0 1', arrows: [['e1', 'e5']], marks: ['e5', 'e8'] }, 'A pin. The knight cannot leave e5 without exposing its king to the rook. Now d4xe5 wins it for free.'],
      ['puzzle', { fen: 'q3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', ans: ['d5c7'], prompt: 'Fork the king and the queen.', hint: 'Find a square where the knight gives check and also attacks the queen.', why: 'Nc7+ checks the king and attacks the queen on a8. The king must move, and the knight takes the queen next.' }],
      ['puzzle', { fen: 'R7/8/8/3k4/8/8/3q4/6K1 w - - 0 1', ans: ['a8d8'], prompt: 'Win the queen with a skewer.', hint: 'Give check along the file where the queen is hiding behind the king.', why: 'Rd8+ forces the king off the d-file, and then the rook takes the queen on d2.' }],
    ], quiz: [
      ['A pinned piece...', ['Cannot move without exposing a more valuable piece', 'Is worth double', 'Is always a pawn'], 0, 'If it is pinned to the king, it cannot legally move at all.'],
      ['Which piece is the best forker?', ['Knight', 'King', 'Pawn on the edge'], 0, 'The knight\'s jumps attack squares in odd directions that other pieces cannot guard.'],
      ['How is a skewer different from a pin?', ['The more valuable piece is in front', 'It only works with queens', 'It is illegal'], 0, 'The big piece has to move first, exposing the one behind.'],
    ] },
    { id: 'tactics2', title: 'Discovered attacks and back-rank mate', mins: 8, blocks: [
      ['p', 'A discovered attack happens when one piece moves out of the way and unmasks an attack by the piece behind it. The piece that moved can make its own threat at the same time, so you get two threats with one move.'],
      ['puzzle', { fen: '4q1k1/5ppp/8/8/4B3/8/8/4R1K1 w - - 0 1', ans: ['e4h7'], prompt: 'Move the bishop with a bigger threat than the queen.', hint: 'The bishop can capture a pawn with check.', why: 'Bxh7+ gives check, and unmasks the rook on the queen. Black has to deal with the check, then Rxe8 wins the queen.' }],
      ['h', 'The back-rank mate'],
      ['p', 'When a king is trapped behind its own pawns, a rook or queen landing on the back rank gives checkmate. It is the most common way beginners lose, so play a move like h3 early to give your king room.'],
      ['puzzle', { fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', ans: ['a1a8'], prompt: 'Mate in one.', why: 'The king cannot step forward because its own pawns block the way, so Ra8 is mate.' }],
    ], quiz: [
      ['What is a discovered attack?', ['Moving a piece to unmask another piece\'s attack', 'Finding a hidden pawn', 'Capturing with a king'], 0, 'The moving piece can also create a second threat.'],
      ['How do you avoid back-rank mate?', ['Make luft: move a pawn so the king has an escape square', 'Never castle', 'Trade queens'], 0, 'A move like h3 gives the king a flight square.'],
    ] },
    { id: 'mates', title: 'Checkmate patterns', mins: 8, blocks: [
      ['p', 'Learn the shapes of the most common checkmates and you will start to see them coming, for you and against you.'],
      ['h', 'Scholar\'s mate'],
      ['p', 'The queen and bishop go after f7, the weakest square near Black\'s king at the start of the game. If Black ignores it, the game ends in four moves. If Black defends, White\'s queen is stuck out in the open. Here Black has played 3...Nf6??, which blocks nothing.'],
      ['puzzle', { fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', ans: ['h5f7'], prompt: 'Mate in one.', why: 'The queen takes f7 and is guarded by the bishop on c4, so the king cannot capture it, and every escape square is covered.' }],
      ['h', 'Smothered mate'],
      ['p', 'A king boxed in by its own pieces can be mated by a knight, since a knight\'s check cannot be blocked.'],
      ['puzzle', { fen: '6rk/6pp/8/6N1/8/8/8/7K w - - 0 1', ans: ['g5f7'], prompt: 'Mate in one.', why: 'The knight checks from f7. The king has no free square, because its own rook and pawns are in the way.' }],
      ['h', 'The ladder mate'],
      ['p', 'Two rooks can drive a king to the edge one rank at a time, like climbing a ladder.'],
      ['puzzle', { fen: '7k/R7/8/8/8/8/8/1R4K1 w - - 0 1', ans: ['b1b8'], prompt: 'Mate in one.', why: 'The rook on a7 cuts off the seventh rank, and the one on b8 gives check along the back rank.' }],
    ], quiz: [
      ['Why is f7 a target at the start of the game?', ['It is guarded only by the king', 'It is a corner', 'The queen cannot go there'], 0, 'Nothing else defends it, so the queen and bishop can pile up.'],
      ['Why can\'t a knight\'s check be blocked?', ['It jumps over other pieces', 'It is worth more', 'It moves diagonally'], 0, 'The only answers are to capture it or move the king.'],
    ] },
    { id: 'endgames', title: 'Endgame basics', mins: 8, blocks: [
      ['p', 'In the endgame there are fewer pieces and the king becomes a fighter. Walk it toward the center and the action.'],
      ['h', 'Opposition'],
      ['p', 'Two kings facing each other with one square between them are in opposition. The player who has to move must give way. Getting your king in front of your pawn, with the opposition, is how you win king and pawn endings.'],
      ['puzzle', { fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', ans: ['e6d6', 'e6f6'], prompt: 'White to move wins. Which king move starts it?', hint: 'Do not push the pawn yet. Step aside to make space.', why: 'Kd6 (or Kf6) takes a step sideways and keeps the king in front of the pawn. Black cannot stop the pawn from reaching the 7th rank, and white will win.' }],
      ['h', 'The rule of the square'],
      ['board', { fen: '8/8/3k4/P7/8/8/8/6K1 b - - 0 1', marks: ['a5', 'd5', 'a8', 'd8'] }, 'A lone pawn on a5 needs 3 moves to queen. Draw a square from the pawn to the queening square. If the defending king is inside it, or can step into it on its move, the king catches the pawn. Here Black plays Kc6, then Kb6 and takes it.'],
      ['ul', ['Activate your king as soon as the queens are off.', 'Rooks belong behind passed pawns, yours or theirs.', 'Passed pawns win endings. Create one and push it.']],
    ], quiz: [
      ['In the endgame, the king should...', ['Hide in the corner', 'Come to the center and fight', 'Stay put'], 1, 'With few pieces left it is safe, and strong.'],
      ['Where should a rook go with a passed pawn?', ['Behind it', 'In front of it', 'Anywhere'], 0, 'Behind a pawn, it supports the pawn all the way and cannot be blocked.'],
    ] },
    { id: 'strategy', title: 'Strategy: pawns, files and plans', mins: 8, blocks: [
      ['p', 'When there is no tactic, you need a plan. Strategy is mostly about three things: the pawn structure, open lines and the activity of your pieces.'],
      ['board', { fen: '6k1/5pp1/8/3P4/8/8/6PP/6K1 w - - 0 1', marks: ['d6', 'd7', 'd8'], arrows: [['d5', 'd8']] }, 'A passed pawn: nothing on the c, d or e files can stop it. Passed pawns are the best long-term trump you can have.'],
      ['board', { fen: '4k3/pp3ppp/8/3p4/8/8/PP3PPP/4K3 b - - 0 1', marks: ['d5'] }, 'An isolated pawn has no friendly pawns on the neighbouring files. It cannot be defended by a pawn, so pieces have to guard it.'],
      ['board', { fen: 'r4rk1/pp3ppp/2p5/8/8/2P5/PP3PPP/R2R2K1 w - - 0 1', marks: ['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8'], arrows: [['d1', 'd8']] }, 'An open file has no pawns on it. Put a rook there, and you can invade.'],
      ['ul', ['Good bishop, bad bishop: a bishop hemmed in by its own pawns on the same color is a bad bishop. Trade it off or free it.', 'Put your pieces where they have the most squares.', 'Make a plan for every move: attack a weakness, open a file, improve your worst piece.']],
    ], quiz: [
      ['A passed pawn is one that...', ['Has no enemy pawns in front on its own or neighbouring files', 'Is on the 7th rank', 'Is protected by a rook'], 0, 'It has a clear run to queen.'],
      ['What do you do with a rook on an open file?', ['Leave it home', 'Use the file to reach the enemy\'s side', 'Trade it for a pawn'], 1, 'An open file is a highway for rooks.'],
    ] },
    { id: 'train', title: 'Train like a player', mins: 7, blocks: [
      ['p', 'The fastest way to improve is not more games. It is the right habits.'],
      ['h', 'The blunder check'],
      ['p', 'Before every move, ask three questions: What does my opponent threaten now? What does my move leave undefended? Does it lose to a check, a capture or a threat? Players of every level lose games by skipping this.'],
      ['puzzle', { fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', ans: ['g7g6', 'd8e7', 'd8f6', 'g8h6'], prompt: 'White threatens Qxf7#. Defend.', hint: 'There are several good answers. 3...Nf6?? loses at once.', why: 'g6 chases the queen, Qe7 and Qf6 guard f7, and Nh6 guards it as well. Qxf7 is only mate if nothing covers the square.' }],
      ['h', 'A weekly routine'],
      ['ul', ['Solve a few tactics puzzles every day. Ten minutes beats an hour on Sunday.', 'Play longer games (10 minutes plus 5 seconds, or more). Fast games teach bad habits.', 'After a loss, find the moment it went wrong before you look at an engine.', 'Learn one basic endgame at a time.', 'Read through one master game a week and guess the moves.']],
      ['tip', 'Lichess is free and has puzzles, lessons and analysis. Chess.com has a free tier too. Go to the Play tab here for a quiet practice game against the bot, and turn on hints when you get stuck.'],
    ], quiz: [
      ['What is the first question in a blunder check?', ['What does my opponent threaten?', 'Can I win a pawn?', 'Is it a sacrifice?'], 0, 'Most blunders ignore a simple threat.'],
      ['What helps most after you lose a game?', ['Playing again immediately', 'Finding where it went wrong', 'Blaming the clock'], 1, 'Your own mistakes teach more than anyone else\'s games.'],
    ] },
  ],
};


const ai = {
  id: 'ai', title: 'Using AI well', tag: 'AI skills', blurb: 'What chatbots really are, how to talk to them so they actually help, how to learn with them without cheating, and how to check what they say.', accent: 'spark',
  lessons: [
    { id: 'what', title: 'What AI chatbots actually are', mins: 6, blocks: [
      ['p', 'A chatbot like Claude is a language model: a program trained on a huge amount of text to predict what words should come next. That sounds simple, but it is enough to explain ideas, write, translate, help with code and work through problems.'],
      ['fig', dg.flow([['Your message', 'Whatever you type'], ['Tokens', 'Cut into small chunks of words'], ['The model predicts', 'One piece at a time, from patterns it learned', 1], ['The reply', 'Built up word by word']], 'How a chatbot answers'), 'It is not looking things up. It is writing the most fitting continuation.'],
      ['h', 'What it is good at'],
      ['ul', ['Explaining the same idea in different ways until one clicks.', 'Brainstorming, drafting and editing.', 'Summarizing long text and making practice questions.', 'Helping you write and debug code.']],
      ['h', 'Where it goes wrong'],
      ['ul', ['It can sound completely sure while being wrong. People call this a hallucination.', 'It may not know recent events, unless it has a search tool turned on.', 'It starts each new chat knowing nothing about you, unless memory is on.', 'It can slip on exact arithmetic or counting.']],
      ['tip', 'Think of it as a very well-read tutor who sometimes bluffs. Brilliant help, but you stay in charge of checking.'],
    ], quiz: [
      ['What does a language model mostly do?', ['Looks answers up on the internet', 'Predicts which words should come next', 'Stores a copy of every website'], 1, 'It writes the most fitting continuation, based on patterns learned in training.'],
      ['What is a hallucination?', ['A confident answer that is actually wrong', 'A picture the AI draws', 'A slow reply'], 0, 'The answer sounds right, which is exactly why you must check it.'],
      ['You open a new chat. What does the AI know about you?', ['Everything you ever did online', 'Only what you tell it, plus any memory you turned on', 'Your grades'], 1, 'It starts fresh each time.'],
    ] },
    { id: 'prompting', title: 'How to talk to AI: the five-part prompt', mins: 8, blocks: [
      ['p', 'Vague in, vague out. A good prompt tells the AI who it is helping, what you want and what a good answer looks like. Five parts cover almost everything.'],
      ['fig', dg.stack([['Goal', 'Why you are asking, and who you are', 1], ['Context', 'What it needs to know: the class, the level, what you already tried'], ['Task', 'The one thing you want done'], ['Format', 'How the answer should look: length, steps, a table, a quiz'], ['Limits', 'What to avoid or keep, and when to stop and ask me']], 'The five parts of a prompt'), 'You do not need all five every time, but each one removes guessing.'],
      ['h', 'The same question, two ways'],
      ['code', 'Weak:\n  explain the three branches of government\n\nStrong:\n  I am a high school sophomore studying for an AP Gov quiz on Monday.\n  Explain the three branches of government and how they check each other.\n  Use short paragraphs and one real example for each.\n  Then ask me three practice questions, one at a time, and wait for\n  my answer before telling me if I am right.'],
      ['p', 'The strong one gets a tailored explanation and turns the AI into a quiz coach. Try building your own below.'],
      ['promptlab'],
    ], quiz: [
      ['Which part of a prompt says how the answer should look?', ['Goal', 'Context', 'Format', 'Limits'], 2, 'Format covers length, steps, tables, quizzes and so on.'],
      ['Which prompt is better?', ['help with my essay', 'I am writing a 5-paragraph essay for English 10 on The Great Gatsby. Here is my thesis. Point out the weakest argument and ask me a question about it, but do not rewrite it.', 'write my essay on Gatsby'], 1, 'It gives the goal, context, task and limits. The last option also asks the AI to do your thinking for you.'],
      ['Why give the AI context?', ['It makes the reply slower', 'It cannot guess your class, level or what you already tried', 'It is polite'], 1, 'It knows nothing about your situation unless you say.'],
    ] },
    { id: 'techniques', title: 'Techniques that work', mins: 8, blocks: [
      ['p', 'Once you can write a clear prompt, a handful of tricks make the answers much better.'],
      ['ul', ['Show an example. "Here is an answer I liked. Write the next one in the same style."', 'Ask it to think step by step for math and logic, so you can follow and check the reasoning.', 'Let it ask you questions. "Before you answer, ask me up to three questions."', 'Iterate. Reply with "shorter", "more concrete", "explain your second point".', 'Ask for options. "Give me three different ways to do this and the trade-offs."', 'Give it a role. "Act as a chess coach for a beginner."', 'Ask it to critique. "What is the weakest part of my answer?"', 'Start a new chat when one has wandered off track. Long, messy chats get confused.']],
      ['code', 'You:  I want to get better at chess. Before you suggest anything,\n      ask me up to three questions about how I play.\nAI:   1. About what is your rating, or how long have you played? ...\nYou:  Around 800. I mostly lose by leaving pieces undefended.\nAI:   Then a daily blunder check will help more than openings. Here is\n      a three-step routine...'],
      ['tip', 'The best prompt often ends with "ask me what you need to know". It turns a guess into a conversation.'],
    ], quiz: [
      ['What does "think step by step" help with?', ['Making the reply longer', 'Showing the reasoning so you can check it', 'Skipping the work'], 1, 'Visible steps are easier to spot mistakes in.'],
      ['The chat has gone off track and the answers keep getting worse. What now?', ['Keep pushing in the same chat', 'Start a new chat and restate what you need', 'Switch off the computer'], 1, 'Long chats can pile up confusion. A fresh start with a clear prompt works better.'],
      ['Which prompt ending turns a guess into a conversation?', ['Be quick.', 'Ask me what you need to know first.', 'Make it perfect.'], 1, 'Letting it ask you questions fills the gaps it would otherwise guess at.'],
    ] },
    { id: 'learning', title: 'Using AI to learn, not to cheat', mins: 7, blocks: [
      ['p', 'AI can make you much better at a subject, or quietly stop you from learning it. The difference is who does the thinking.'],
      ['fig', dg.steps([['Did I try the problem first?', 'Struggling for a few minutes is where learning happens'], ['Am I asking it to teach me or to do it for me?'], ['Would my teacher be fine with how I am using it?', 'Read your class and school rules'], ['Could I explain the result without the AI?', 'If not, go back and ask it to teach you']], 'Four questions before you ask'), 'If you can answer yes to all four, you are using it well.'],
      ['h', 'Good uses'],
      ['ul', ['"Quiz me on chapter 4, one question at a time."', '"Here is my attempt and where I got stuck. Do not solve it. Ask me guiding questions."', '"Explain this idea three different ways."', '"Make me a study plan for the next five days."', '"Check my reasoning after I have tried it."']],
      ['h', 'Not okay'],
      ['ul', ['Handing in its writing or answers as your own.', 'Using it on graded work when the rules say not to.', 'Copying sources it invented. Check that every source is real.']],
      ['warn', 'Schools and teachers have different rules, and some work must be done without AI. If you are not sure, ask first. Breaking the rule costs far more than asking.'],
    ], quiz: [
      ['Which request uses AI to learn?', ['Write my history essay', 'I tried this math problem and got stuck here. Ask me guiding questions, do not solve it.', 'Give me the answers to the worksheet'], 1, 'You do the thinking and it coaches.'],
      ['What should you do if you do not know whether AI is allowed on an assignment?', ['Use it and hope', 'Ask the teacher first', 'Use it but change a few words'], 1, 'Asking is free. A violation is not.'],
    ] },
    { id: 'verify', title: 'Checking what AI tells you', mins: 7, blocks: [
      ['p', 'Because chatbots can be confidently wrong, checking is part of using them, not an extra. The good news is that it is quick once it is a habit.'],
      ['fig', dg.flow([['Claim', 'Something it said that matters'], ['Is it checkable?', 'A fact, number or piece of code'], ['Second source', 'Textbook, official site, teacher', 1], ['Test it', 'Run the code, redo the math'], ['Keep or toss', 'Only keep what you can back up']], 'A quick way to check an answer'), 'The more it matters, the more you check.'],
      ['ul', ['Ask for sources, then open them. Chatbots sometimes invent convincing-looking citations that do not exist.', 'Check facts against a textbook, an official site or your teacher.', 'Redo any math yourself, or use a calculator.', 'Run code and test it before you trust it.', 'Be extra careful with health, legal and money questions. Use it to understand, then ask a professional or adult.', 'Ask it: "How sure are you, and what could be wrong with this answer?"']],
      ['tip', 'If an answer is surprising, specific and unsourced (a date, a quote, a statistic), that is exactly when to check.'],
    ], quiz: [
      ['The AI gives you a source link and a quote. What should you do?', ['Trust it, it has a citation', 'Open the source and make sure it exists and says that', 'Ask the AI if it is real'], 1, 'Invented citations are common. Go to the real page.'],
      ['Which kind of question needs the most careful checking?', ['Rhyming words for a poem', 'Medicine dosage', 'A name for your chess club'], 1, 'The cost of being wrong is highest. Ask a professional.'],
    ] },
    { id: 'code', title: 'AI for coding, and Claude Code', mins: 9, blocks: [
      ['p', 'Coding is where AI shines, because you can run the result and see if it works. A few habits separate people who learn from it from people who just paste.'],
      ['ul', ['Paste the exact error message and the code, then say what you expected and what happened instead.', 'Ask it to explain the fix, line by line, so you learn the reason.', 'Work in small steps and test after each one.', 'Never run a command you do not understand, especially anything with sudo, rm, or curl piped into bash. Ask what it does first.', 'Ask "what does this change?" before you accept a change to your code.']],
      ['code', 'Good prompt:\n  This Python script should print each line of notes.txt in capitals.\n  I get: AttributeError: \'list\' object has no attribute \'upper\'\n  Here is the code: ...\n  Explain what the error means and fix it, then show me how to test it.'],
      ['h', 'Claude Code in your terminal'],
      ['p', 'You already use it. Claude Code lives in your terminal, reads your project, edits files and runs commands, asking permission as it goes. It works best when you treat it like a teammate.'],
      ['ul', ['Give it a clear goal and, for big jobs, ask it to make a plan first.', 'Read what it wants to change before you approve.', 'Commit your work often with git, so you can always go back.', 'Ask it to explain any part you do not follow.']],
      ['warn', 'Never paste passwords, API keys or tokens into any chat. If you ever do by accident, change that password or key straight away.'],
    ], quiz: [
      ['What makes a good bug report to an AI?', ['"it broke"', 'The exact error, your code, what you expected and what happened', 'A screenshot of your desktop'], 1, 'The more precisely you describe the failure, the better the fix.'],
      ['The AI suggests a command you do not understand. What do you do?', ['Run it, it is probably fine', 'Ask it to explain exactly what the command does before running it', 'Add sudo to be safe'], 1, 'Some commands delete files or open your machine to others.'],
      ['Why commit often when using Claude Code?', ['So you can go back if a change goes wrong', 'It makes the code faster', 'It is required by Linux'], 0, 'Version control is your undo button.'],
    ] },
    { id: 'privacy', title: 'Privacy, safety and scams', mins: 7, blocks: [
      ['p', 'Anything you type into a chatbot goes to a company\'s computers. Some services keep chats, and some let people review them to improve the product. Settings differ, so assume a chat is not a diary.'],
      ['h', 'Do not paste'],
      ['ul', ['Passwords, recovery codes, API keys or tokens.', 'Your home address, phone number, student ID or birth date.', 'Other people\'s private messages, photos or personal details.', 'Anything from a test or assignment that you are not allowed to share.']],
      ['h', 'AI makes scams better'],
      ['ul', ['Phishing messages are now well written, so spelling mistakes are no longer a clue. Check the link and the sender instead.', 'Voices and faces can be faked. If a message from someone you know asks for money or codes, call them back on a number you already have.', 'Agree a family code word for emergencies, and ask for it if a call sounds off.']],
      ['p', 'And be decent with it: do not use AI to impersonate, bully or embarrass anyone. Fake images and voices can seriously hurt real people, and in many places they are illegal.'],
      ['tip', 'A good rule: if you would not put it on a poster in the hallway, think twice before putting it into a chat.'],
    ], quiz: [
      ['Which one is safe to paste into a chatbot?', ['Your Wi-Fi password', 'A paragraph from a public Wikipedia article you want summarized', 'Your friend\'s private messages'], 1, 'Public text is fine. Passwords and other people\'s private details are not.'],
      ['Someone calls in a voice that sounds like your cousin and asks you to send money. What do you do?', ['Send it quickly', 'Hang up and call your cousin back on their usual number', 'Ask them to text a photo'], 1, 'Voices can be cloned. Calling back on a number you already trust beats any amount of listening.'],
    ] },
    { id: 'projects', title: 'Build with it: projects and habits', mins: 8, blocks: [
      ['p', 'The best way to get good is to use it on things you actually care about. Here are projects that fit what you are already doing.'],
      ['ul', ['A study guide for each of your classes: paste your notes (not private info) and ask for a one-page summary plus 10 practice questions.', 'A chess coach: paste a game you lost and ask it to point out the first mistake, then quiz you on the position.', 'A car maintenance plan: tell it your car and mileage and ask what is due. Then check your manual.', 'A tiny script: rename a folder of files, or work out your grade from your scores. Ask it to explain each line.', 'A practice terminal sparring partner: ask it for new command line challenges after you finish the ones in Brain.']],
      ['h', 'A routine that works'],
      ['fig', dg.steps([['Try it yourself first', 'Even for five minutes'], ['Ask with the five parts', 'Goal, context, task, format, limits'], ['Check the answer', 'A second source, or test it'], ['Say what you learned', 'Write it in your own words in a Brain note']], 'A learning routine with AI'), 'The last step is the one that makes it stick.'],
      ['tip', 'Keep a prompt library: when a prompt works well, save it in a Brain note with a title. In a month you will have your own toolbox.'],
    ], quiz: [
      ['Which step makes what you learned stick?', ['Copying the answer', 'Explaining it in your own words afterwards', 'Asking again'], 1, 'Writing it yourself is the real practice.'],
      ['Why keep a prompt library?', ['To reuse prompts that worked', 'It is required', 'It makes the AI faster'], 0, 'Good prompts are worth keeping.'],
    ] },
  ],
};

export const COURSES = [chess, cyber, car, ai];
