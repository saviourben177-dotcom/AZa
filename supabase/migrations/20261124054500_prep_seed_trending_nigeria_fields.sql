-- Adds four Prep fields identified as missing from direct user feedback
-- (a course mate wanted data analysis specifically; other people who
-- uninstalled the app didn't find skills they were looking for) —
-- matched against currently trending skills being learned in Nigeria:
-- data analysis, ghost writing/copywriting, client acquisition and
-- retention, and automation/bot building (Telegram, WhatsApp, etc).
--
-- "Data & AI" (data-ai, seeded earlier) is kept as-is — it's genuinely a
-- different track (ML/statistics fundamentals) from applied data
-- analysis (spreadsheets, SQL, dashboards, turning data into business
-- decisions), which is what "data analysis" means to most job-seekers
-- searching for it. Both now exist side by side rather than overloading
-- one field to mean two different things.

insert into public.prep_fields (slug, name, description, icon, sort_order) values
  ('data-analysis', 'Data Analysis', 'Spreadsheets, SQL, dashboards, and turning data into business decisions.', 'BarChart3', 6),
  ('copywriting-ghostwriting', 'Copywriting & Ghostwriting', 'Persuasive writing, ghostwriting fundamentals, and client-ready copy.', 'PenLine', 7),
  ('client-acquisition-retention', 'Client Acquisition & Retention', 'Finding clients, pitching, onboarding, and keeping them long-term.', 'Handshake', 8),
  ('automation-bot-building', 'Automation & Bot Building', 'Chatbots, workflow automation, and building on WhatsApp/Telegram.', 'Bot', 9);

-- -----------------------------------------------------------------------
-- Data Analysis
-- -----------------------------------------------------------------------
with f as (select id from public.prep_fields where slug = 'data-analysis')
insert into public.prep_questions (field_id, prompt, options, correct_option_index, explanation, difficulty)
select f.id, prompt, options::jsonb, correct_option_index, explanation, difficulty from f, (values
  ('In a spreadsheet, what does the VLOOKUP function do?',
   '["Deletes duplicate rows automatically", "Searches for a value in one column and returns a related value from another column", "Sorts a column alphabetically", "Counts the number of blank cells"]',
   1, 'VLOOKUP searches for a value in the leftmost column of a range and returns a corresponding value from another specified column in the same row.', 'easy'),
  ('What is a "pivot table" used for?',
   '["Rotating a chart 90 degrees", "Summarizing and reorganizing large datasets into a more digestible view", "Converting a spreadsheet into a PDF", "Encrypting sensitive data"]',
   1, 'A pivot table lets you summarize, group, and reorganize data (totals, averages, counts by category) without writing formulas for each view.', 'easy'),
  ('In SQL, which clause is used to filter rows before they are grouped?',
   '["HAVING", "WHERE", "ORDER BY", "GROUP BY"]',
   1, 'WHERE filters individual rows before any grouping happens. HAVING filters groups after GROUP BY has been applied.', 'medium'),
  ('What does "data cleaning" typically involve?',
   '["Deleting an entire dataset to start fresh", "Fixing or removing incorrect, incomplete, duplicate, or inconsistent data", "Formatting cells with color", "Backing up a spreadsheet"]',
   1, 'Data cleaning means identifying and correcting errors, duplicates, missing values, and inconsistencies so analysis isn''t skewed by bad data.', 'easy'),
  ('Why might an analyst look at both the mean and the median of a dataset?',
   '["They always give the same answer, so it is just a formality", "The median is less affected by extreme outliers, so comparing them reveals if outliers are skewing the mean", "Only beginners calculate both", "The mean is always more accurate than the median"]',
   1, 'A large difference between mean and median often signals outliers or a skewed distribution — the median is more robust to extreme values than the mean.', 'medium'),
  ('What is the main purpose of a dashboard in business reporting?',
   '["To store raw data permanently", "To give stakeholders an at-a-glance visual summary of key metrics for faster decision-making", "To replace the need for any further analysis", "To encrypt sensitive company data"]',
   1, 'A dashboard presents key metrics visually so decision-makers can quickly understand performance without digging through raw data themselves.', 'easy'),
  ('What does it mean when two variables are said to be "correlated"?',
   '["One variable definitely causes the other", "They tend to move together in a predictable pattern, without necessarily implying causation", "They are always measured in the same unit", "They cannot both be true at once"]',
   1, 'Correlation describes a statistical relationship where variables move together, but it does not by itself prove that one causes the other.', 'medium'),
  ('Why would a data analyst use a bar chart instead of a line chart for certain data?',
   '["Bar charts are always more accurate", "Bar charts are better for comparing distinct categories, while line charts are better for showing trends over continuous time", "Line charts cannot show more than one series", "There is no real difference"]',
   1, 'Bar charts suit comparisons between separate categories (e.g. sales by region); line charts suit trends over a continuous variable like time.', 'easy')
) as q(prompt, options, correct_option_index, explanation, difficulty);

-- -----------------------------------------------------------------------
-- Copywriting & Ghostwriting
-- -----------------------------------------------------------------------
with f as (select id from public.prep_fields where slug = 'copywriting-ghostwriting')
insert into public.prep_questions (field_id, prompt, options, correct_option_index, explanation, difficulty)
select f.id, prompt, options::jsonb, correct_option_index, explanation, difficulty from f, (values
  ('What is the main goal of copywriting?',
   '["To entertain readers with no other purpose", "To persuade a reader to take a specific action, such as buying or signing up", "To document facts as neutrally as possible", "To fill space on a page"]',
   1, 'Copywriting is persuasive writing aimed at prompting a specific action from the reader — a purchase, a signup, a click.', 'easy'),
  ('What does "ghostwriting" mean?',
   '["Writing horror stories specifically", "Writing content on someone else''s behalf, which is published under their name instead of the writer''s", "Writing anonymous negative reviews", "Writing only at night"]',
   1, 'A ghostwriter writes content — books, posts, speeches — that is published under the client''s name, with the ghostwriter staying uncredited by agreement.', 'easy'),
  ('What is a "call to action" (CTA) in copywriting?',
   '["A legal disclaimer at the end of an ad", "A clear instruction telling the reader exactly what to do next", "The headline of a piece of copy", "A list of product features"]',
   1, 'A CTA is the specific, clear instruction — "Sign up today," "Buy now" — that tells the reader exactly what step to take next.', 'easy'),
  ('Why do copywriters often focus on benefits rather than just features?',
   '["Features are illegal to mention in ads", "Benefits explain what the feature actually means for the reader''s life, which is usually more persuasive", "Benefits are always shorter to write", "There is no real difference between the two"]',
   1, 'A feature describes what something is or does; a benefit explains why that matters to the reader — benefits tend to connect more directly to the reader''s needs.', 'medium'),
  ('What does "matching the client''s voice" mean in ghostwriting?',
   '["Recording the client speaking and transcribing it word for word", "Writing in a tone, style, and vocabulary consistent with how the client would naturally express themselves", "Copying another writer''s published style", "Always using formal, academic language"]',
   1, 'Matching voice means the writing sounds like the client — their tone, word choices, and rhythm — even though someone else wrote it.', 'medium'),
  ('Why is knowing your target audience important before writing copy?',
   '["It only matters for legal compliance", "Different audiences respond to different language, concerns, and appeals, so copy aimed at everyone often persuades no one", "Audience research is optional if the product is good enough", "It is only relevant for video content"]',
   1, 'Copy written with a specific audience''s concerns and language in mind is far more persuasive than generic copy aimed at no one in particular.', 'easy'),
  ('What is "editing for clarity" primarily concerned with?',
   '["Making sentences as long and detailed as possible", "Removing confusion, ambiguity, and unnecessary complexity so the reader understands quickly", "Adding more adjectives", "Changing the font size"]',
   1, 'Clarity editing strips out anything that makes a reader work harder than necessary to understand the point — ambiguous phrasing, jargon, and clutter.', 'easy'),
  ('What is a common first step before writing a sales page or ad copy?',
   '["Writing the headline last, after everything else is done", "Researching the product, audience, and what makes this offer different from alternatives", "Publishing a draft immediately to save time", "Copying a competitor''s copy directly"]',
   1, 'Good copy usually starts with research — understanding the product, the audience''s pain points, and what makes this particular offer worth choosing.', 'medium')
) as q(prompt, options, correct_option_index, explanation, difficulty);

-- -----------------------------------------------------------------------
-- Client Acquisition & Retention
-- -----------------------------------------------------------------------
with f as (select id from public.prep_fields where slug = 'client-acquisition-retention')
insert into public.prep_questions (field_id, prompt, options, correct_option_index, explanation, difficulty)
select f.id, prompt, options::jsonb, correct_option_index, explanation, difficulty from f, (values
  ('What does "client acquisition" refer to?',
   '["Keeping existing clients happy over time", "The process of gaining new clients or customers for a business", "Firing underperforming clients", "Legal paperwork for a business merger"]',
   1, 'Client acquisition is the process and set of strategies used to bring in new clients or customers.', 'easy'),
  ('Why is client retention often considered as important as client acquisition?',
   '["Retention requires no effort once a client signs up", "Keeping an existing client is often cheaper than acquiring a new one, and loyal clients can generate repeat business and referrals", "New clients are always more profitable than repeat ones", "Retention is only relevant for subscription businesses"]',
   1, 'Acquiring a new client typically costs more than retaining an existing one, and satisfied repeat clients often bring referrals, making retention highly valuable.', 'medium'),
  ('What is a common purpose of a "sales pitch"?',
   '["To list every feature of a product in as much detail as possible", "To clearly communicate value and persuade a prospective client to take the next step", "To avoid answering the client''s questions", "To finalize a legal contract"]',
   1, 'A pitch is meant to communicate value clearly and move the prospect toward a decision — not to overwhelm them with every possible detail.', 'easy'),
  ('What does "following up" with a prospective client typically mean?',
   '["Immediately asking for payment with no prior conversation", "Reaching out again after initial contact to continue the conversation, answer questions, or move the relationship forward", "Reporting them to a regulator", "Ending all communication after the first message"]',
   1, 'Following up means checking back in after an initial interaction — many sales are lost simply because no one followed up after the first contact.', 'easy'),
  ('Why might a business ask for client feedback regularly?',
   '["Feedback is only useful for legal records", "It helps identify problems early, improve service, and shows clients their opinion matters, which supports retention", "Feedback has no real impact on client relationships", "It is required by law in most industries"]',
   1, 'Regular feedback helps catch issues before they cause a client to leave, and shows clients the business values their experience — both support retention.', 'easy'),
  ('What is a "referral" in the context of client acquisition?',
   '["A legal document transferring ownership of a business", "A recommendation from an existing client that brings in a new client", "A discount code", "A type of invoice"]',
   1, 'A referral is when an existing client recommends your business to someone else, who then becomes a new client — often a low-cost, high-trust acquisition channel.', 'easy'),
  ('Why is clearly setting expectations with a new client important early on?',
   '["It is only a formality with no practical effect", "It reduces misunderstandings later about scope, timeline, and deliverables, which helps retention", "Expectations should only be discussed if something goes wrong", "It makes the relationship feel overly formal and should be avoided"]',
   1, 'Clear expectations around scope, timeline, and deliverables set early prevent later disputes and disappointment — a major cause of client churn.', 'medium'),
  ('What does "client onboarding" refer to?',
   '["The process of ending a client relationship", "The process of welcoming and setting up a new client so they can successfully start working with you", "A type of sales discount", "A legal review of a contract"]',
   1, 'Onboarding is the process of welcoming a new client and getting them set up — introducing processes, expectations, and next steps — which shapes their first impression and long-term retention.', 'easy')
) as q(prompt, options, correct_option_index, explanation, difficulty);

-- -----------------------------------------------------------------------
-- Automation & Bot Building
-- -----------------------------------------------------------------------
with f as (select id from public.prep_fields where slug = 'automation-bot-building')
insert into public.prep_questions (field_id, prompt, options, correct_option_index, explanation, difficulty)
select f.id, prompt, options::jsonb, correct_option_index, explanation, difficulty from f, (values
  ('What is the main purpose of a chatbot on a platform like WhatsApp or Telegram?',
   '["To replace the entire platform with a new app", "To automatically respond to and handle user messages without a human needing to reply to each one", "To block all incoming messages", "To only work during business hours"]',
   1, 'A chatbot automates responses to common messages or tasks, reducing the need for a human to manually reply to every message.', 'easy'),
  ('What is a "webhook" commonly used for in automation?',
   '["A physical device that connects to the internet", "A way for one system to automatically notify another system in real time when a specific event happens", "A type of password", "A backup file format"]',
   1, 'A webhook is a way for an app to send real-time data to another app automatically when a specific event occurs, rather than requiring manual checks.', 'medium'),
  ('What does an API allow a bot to do?',
   '["Only display static text with no external data", "Communicate with other software or services to send and receive data", "Run without any internet connection", "Automatically fix bugs in its own code"]',
   1, 'An API (Application Programming Interface) lets a bot send requests to and receive data from other software or services, like a weather service or a payment processor.', 'easy'),
  ('In a bot-building context, what is a common use for "workflow automation" tools (like Zapier or similar)?',
   '["Writing an entire app from scratch with no coding", "Connecting different apps so an action in one automatically triggers an action in another, without manual work", "Permanently replacing all human customer support", "Only sending marketing emails"]',
   1, 'Workflow automation tools connect different apps/services so a trigger in one (like a new form submission) automatically causes an action in another, cutting out manual steps.', 'easy'),
  ('Why might a business use a WhatsApp or Telegram bot for customer service?',
   '["It completely eliminates the need for any human staff", "It can instantly answer common questions and route more complex ones to a human, saving time for both the business and the customer", "Bots are required by law for all businesses", "It only works for businesses with no website"]',
   1, 'A bot can instantly handle frequently asked questions and simple tasks, freeing human staff to focus on more complex requests — a time-saver for both sides.', 'medium'),
  ('What does it mean for a bot to have "intents" in a conversational design context?',
   '["The bot''s legal terms of service", "The different types of goals or requests a user might express, which the bot is designed to recognize and respond to", "A setting that controls how fast the bot replies", "The bot''s programming language"]',
   1, 'An "intent" represents a category of user goal (e.g. "check order status," "request a refund") that a conversational bot is designed to recognize and handle appropriately.', 'medium'),
  ('What is a key risk of over-automating customer interactions without any human fallback?',
   '["Customers will always prefer bots over humans in every situation", "Customers with complex or unusual issues can get stuck with no way to reach a real person, causing frustration", "There is no risk at all if the bot is well-built", "Automation always reduces costs with no downsides"]',
   1, 'Without a clear path to a human for complex or unusual issues, customers can get stuck in a frustrating loop, which can damage trust in the business.', 'medium'),
  ('What is typically the first step in building a useful automation or bot for a business process?',
   '["Writing code immediately without any planning", "Clearly identifying the repetitive task or problem the automation is meant to solve", "Choosing a programming language before understanding the problem", "Launching it to all users before any testing"]',
   1, 'Good automation starts with clearly understanding the specific repetitive task or problem to solve — building first and figuring out the purpose later tends to produce automations that don''t actually help.', 'easy')
) as q(prompt, options, correct_option_index, explanation, difficulty);
