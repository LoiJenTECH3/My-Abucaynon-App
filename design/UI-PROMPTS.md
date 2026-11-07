# My Abucaynon App: UI Design Image-Generation Prompts

Prompts for generating UI mockups with AI image tools. They are based on [SPEC.md](../SPEC.md) (screen map §6, accessibility rules §3G) and [IMPLEMENTATION_PLAN.md](../IMPLEMENTATION_PLAN.md).

**How to use:** paste the **style block** (§1) in front of every screen prompt so each image looks like the same app. Wherever a prompt says `[STYLE BLOCK]`, replace it with the full text of §1.

> The color palette is a suggestion. The spec doesn't set one, so change it if the barangay has official colors.

---

## 0. App intro (short context for any image tool)

```
My Abucaynon is a modern, bilingual (English/Filipino) mobile app for residents
of Brgy. 91 Abucay, Tacloban City, Philippines: "Every barangay service in one
tap." Residents request barangay clearances and certificates, report community
problems, post lost & found items, book the basketball court or rent chairs,
tables, and tents, and get announcements and activity reminders, then track
each item's status from home. Barangay staff use the same app on the web at the
hall. Design it clean, warm, and trustworthy, with large text and simple
navigation for seniors and first-time smartphone users.
```

---

## 1. Style block (put this before every prompt)

```
High-fidelity mobile app UI mockup, iPhone/Android portrait frame, clean modern
civic design for "My Abucaynon", a barangay services app for Brgy. 91 Abucay,
Tacloban City, Philippines. Tagline: "Every barangay service in one tap".

Visual style: friendly, trustworthy local-government feel, not corporate.
Primary color deep civic blue (#1E4E8C), accent warm sun yellow (#F2B705),
success green (#2E7D32), warning amber (#ED8C00), error red (#C62828),
off-white background (#F7F8FA), white cards with soft 12px rounded corners
and subtle shadows. Simple circular placeholder barangay emblem (no real seal).

Built for seniors and low digital literacy: large readable sans-serif text
(Inter / Plus Jakarta Sans), body 17–18pt, bold headings, high WCAG AA contrast,
big 48dp+ tap targets, generous spacing, every icon paired with a text label
(lucide-style line icons). Bottom tab bar: Home | Services | Notifications | Profile.
Colored status pills with text. No clutter, no dense tables, no tiny text.
Flat vector UI, Dribbble/Behance quality, crisp, realistic content.
```

**Negative prompt / avoid:**

```
blurry text, gibberish text, tiny fonts, dark neon cyberpunk, glassmorphism overload,
crowded layout, real government logos, photos of real people's faces,
payment or price fields, chat bubbles
```

---

## 2. Overview (one image with several screens)

Good for mood boards and the capstone deck.

```
[STYLE BLOCK] Presentation board showing 5 phone screens side by side on a soft
blue gradient background: (1) language picker "English / Filipino",
(2) Home dashboard with 6 service tiles, (3) clearance request detail with status
timeline and QR code, (4) court booking calendar with hourly slots,
(5) notifications inbox. Consistent design system across all screens.
```

---

## 3. Resident screens

### 3.1 Onboarding: language picker

```
[STYLE BLOCK] Onboarding screen. Top: barangay emblem and "My Abucaynon".
Two large selectable cards: "English" and "Filipino", one selected with a blue
border and checkmark. Big blue "Continue" button at the bottom.
```

### 3.2 Onboarding: data privacy consent

```
[STYLE BLOCK] Data privacy consent screen titled "Data Privacy (RA 10173)".
Scrollable plain-language summary with short bullet points, a large checkbox
"I agree to the Privacy Policy", primary button "Agree and continue",
secondary text link "Read full policy".
```

### 3.3 Home

```
[STYLE BLOCK] Resident Home screen. Header greeting "Magandang umaga, Juan!" with
a small yellow "Pending verification: visit the hall" banner. A red "URGENT"
announcement card about a flood advisory. A 2x3 grid of large service tiles with
icon + label: "Clearance & Certificates", "Report a Problem", "Lost & Found",
"Court & Equipment", "Announcements", "Activities". Section "My active items"
with 2 compact cards showing status pills "Under Review" and "Approved".
Bottom tab bar with Home active.
```

### 3.4 Requests: document catalog

```
[STYLE BLOCK] Document catalog screen "Request a Document". Three large list
cards: "Barangay Clearance", "Certificate of Residency", "Certificate of
Indigency", each with a document icon, a one-line description, and a chevron.
No prices shown.
```

### 3.5 Requests: request detail

```
[STYLE BLOCK] Request detail screen. Reference number "ABC-2026-000123" in large
bold monospace, with a QR code below it. Status pill "Ready for Pickup" in green.
Vertical timeline: Submitted ✓, Under Review ✓, Ready for Pickup (current),
Released (upcoming), each with a date and time. An info card says
"Bring a valid ID to the Barangay Hall, Mon–Fri 8:00–12:00, 13:00–17:00".
```

### 3.6 Reports: new report form

```
[STYLE BLOCK] "Report a Problem" form. Category chips with icons: Noise, Garbage,
Drainage/Flooding, Street Lights, Road Damage, Peace & Order, Others
(Drainage selected). Large description text area, "Purok" dropdown showing
"Purok 4", an optional small map preview with a pin, a landmark field,
3 photo upload slots (one filled with a thumbnail), and a toggle
"Hide my name from the assigned official". Big "Submit Report" button.
```

### 3.7 Lost & Found board

```
[STYLE BLOCK] Lost & Found board. Segmented control "Lost | Found" with Found
active, a search bar, filter chips (Category, Date). Two-column cards with a photo
thumbnail, a title like "Black umbrella" or "Wallet", location text, date, and an
"Open" status pill. Floating button "+ Post Item".
```

### 3.8 Bookings: court day view

```
[STYLE BLOCK] Basketball court booking day view. Month strip at the top with the
selected date highlighted. A vertical list of 16 large hourly slot buttons from
6:00 AM to 10:00 PM, color-coded with text labels: "Available" (white),
"Taken" (grey), "Blocked – Event" (striped), "Yours" (blue), with 7–9 PM selected.
Legend at the top. Sticky bottom button "Book 7:00–9:00 PM".
```

### 3.9 Bookings: equipment rental

```
[STYLE BLOCK] Equipment rental screen. Date range picker "Nov 20 – Nov 21".
Item rows with steppers: "Monobloc chairs: 30 (120 available)",
"Tables: 5 (12 available)", "Tents: 1 (3 available)". Note "Pick up and return
at the Barangay Hall". Button "Request Booking".
```

### 3.10 Activity detail

```
[STYLE BLOCK] Activity detail screen with a banner image of a community clean-up
drive, title, date and time, venue "Barangay Hall Grounds", details text,
and a large toggle "Remind me the day before" turned on.
```

### 3.11 Notifications inbox

```
[STYLE BLOCK] Notifications inbox. List items with an icon, bold title, short
body, and time ago, for example "Your clearance is ready for pickup",
"Report #45 is now In Progress", "Booking approved". Unread items have a blue dot
and a light blue background. Tab bar badge showing 3.
```

### 3.12 Profile

```
[STYLE BLOCK] Profile screen. Avatar initials "JD", name, "Purok 3", a green
"Verified resident" badge. Large list rows with icons: Personal details,
Language (Filipino), Notifications, Privacy Policy, Help & Guide, About,
Delete account (red text), Sign out.
```

---

## 4. Staff tools (web for the hall desktop)

These use a desktop frame rather than the mobile style block, but keep the same design system.

### 4.1 Staff dashboard

```
High-fidelity desktop web admin dashboard, 1440x900, same design system as the
My Abucaynon mobile app (deep civic blue #1E4E8C, yellow accent #F2B705, white
cards, large readable text). Left sidebar with icon + label nav: Dashboard,
Requests, Reports, Lost & Found, Bookings, Inventory, Announcements, Activities,
Residents, Roles & Users, Committees, Settings, Audit Log, Analytics.
Main area: queue count cards ("Requests pending: 12", "Reports unassigned: 5",
"Bookings to approve: 4", "Residents to verify: 8"), a "Requests queue" table
sorted oldest first with Ref No., Document, Resident, Status pill, and Age in
hours highlighted when overdue, and a small chart "Median turnaround by document
type". Clean, spacious, professional civic SaaS look.
```

### 4.2 Counter mode (document release)

```
High-fidelity desktop web screen, 1440x900, same My Abucaynon design system.
Counter mode screen: a large search box "Scan or enter reference number", a
result card for ABC-2026-000123 with resident name, document type, and a
"Ready for Pickup" pill, a checkbox "I confirmed the resident's valid ID",
and a big green "Release Document" button.
```

---

## 5. Tips

- **Keep on-screen text short and quoted.** Image models garble long text. Treat generated text as placeholder and replace it with real i18n strings when you rebuild the design in Figma or code.
- **Filipino versions:** swap labels in the prompt, for example "Humiling ng Dokumento", "Mag-ulat ng Problema", "Nawala at Natagpuan".
- **One screen per prompt** gives production-quality mockups. Use the overview prompt (§2) for mood boards and presentations.
- **Stay in scope:** don't add fees, payments, RSVP/headcount, chat, or SMS. These are out of scope for v1 (SPEC §2).
