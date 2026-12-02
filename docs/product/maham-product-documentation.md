<!--
Product documentation for Maham Security, written by the owner (originally a Google Doc,
"Maham Documentation"). It describes each module's business rules. Passwords and the
database connection string were removed before it was added here.
Where this document and the code disagree, the code describes what the apps actually do.
-->

# Repository Details

## 1. Backend Repository

**Git Repository:  
**git@gitlab.com:ajay.p/security-saas-backend.git

**Branch:** production

## 2. Frontend Repository – Web Portals

**Git Repository:  
**git@gitlab.com:ajay.p/security-saas-portal.git

**Branch:** production

### Included Web Portals

The frontend repository includes the following panels:

- Admin Panel

- Security Company Panel

- Site Management Panel

# **Database Details**

**Database Type:** MongoDB Atlas

**Connection URL:**

****[database connection string removed; it is in the server settings]



# **Deployment Process – Frontend & Backend**

Follow the steps below to deploy the latest changes for the frontend and backend.

## **1. Navigate to the Project Directory**

Open the server terminal and navigate to the respective project directory (Frontend or Backend).

## **2. Pull the Latest Code**

Run the following command to fetch and update the latest code from the configured Git branch:

git pull

## **3. Build the Project**

After pulling the latest code, run the following command:

npm run build

## **4. Repeat for Both Projects**

Perform the above steps separately for both the **Frontend** and **Backend** project directories.

**Note:** Ensure that you are in the correct project directory before executing the commands. Also, confirm that the build completes successfully before considering the deployment complete.

**New Database Setup**

When the API starts against a new database, it fills the shared lists itself. Point DATABASE_URL at the empty database and start the server. There is no manual import for the super admin, permissions, policy templates, admin CMS pages, or the country, state, and city lists.

The server connects to MongoDB, then runs the steps below in this order. A step that finds its rows already there leaves those rows in place. If seeding fails, the server log says Startup seeding failed. The API has already started listening.

Companies, sites, employees, company roles, and packages are not created by this start. Those are added later from the panels. A few other lists wait until someone opens that screen for the first time.

# **1. What runs as soon as the server starts**

These five steps run on every start, after MongoDB connects. On a new database they insert the rows. On a database that already has them, they add only what is missing, except where a step says it refreshes a label.

| **Order** | **What is created**                                            | **On a later start**                                                                                      |
|-----------|----------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------|
| 1         | Super Admin, if no Admin user exists                           | Skipped when any Admin user is already stored                                                             |
| 2         | 218 permissions, in English, Arabic, Hindi, and Urdu           | Missing permissions are inserted. Names already saved are kept, except the label refreshes in section 3   |
| 3         | 7 policy templates                                             | A template code that is already stored keeps its title                                                    |
| 4         | 3 admin CMS pages: privacy policy, terms, and end-user license | A page is inserted only when that type is missing. A language is filled only when its text is still empty |
| 5         | 250 countries, 5,084 states, and 150,573 cities                | A collection that already has any row is skipped, including a partial import                              |

# **2. Super Admin**

The first account is created when the users collection has no user whose type is Admin. The name is Super Admin. The email is saas@admin.com. The mobile is +91 8141362869. The password is set in backend/src/server.ts. Change that password after the first sign-in.

If an Admin user is already in the database, this step does nothing. It does not reset the password of an existing Admin.

# **3. Permissions**

The permission catalog is inserted for the role screens. There are 62 Admin permissions and 156 Company permissions. Each permission stores a show name and a module name in English, Arabic, Hindi, and Urdu. A new permission is active.

A permission that is already stored is not replaced from the catalog. Names edited in the admin panel stay as they were. Four groups are refreshed on every start so an older database keeps the current labels: peer verification names in all four languages, the English label Change Admin Password under Admin Management, the English Selfie Request labels, and the English Company Member names.

| **Group**           | **Count** | **Used for**            |
|---------------------|-----------|-------------------------|
| Admin permissions   | 62        | The Admin role screen   |
| Company permissions | 156       | The company role screen |

# **4. Policy templates**

Seven policy templates are inserted for the company policy screens. Each one has a code and a title in English, Hindi, Arabic, and Urdu. A code that is already stored keeps the title that is already saved. The start does not write policy body text and does not create a policy for a company.

| **Code**        | **English title** |
|-----------------|-------------------|
| GENERAL         | General Policy    |
| ATTENDANCE      | Attendance Policy |
| LEAVE           | Leave Policy      |
| CODE_OF_CONDUCT | Code of Conduct   |
| SAFETY          | Safety Policy     |
| UNIFORM         | Uniform Policy    |
| PAYROLL         | Payroll Policy    |

# **5. Admin CMS pages**

After the Super Admin exists, three CMS pages are stored on that Admin account. They are the pages the public site reads: privacy policy, terms and conditions, and the end-user license. Each page is stored in English, Arabic, Hindi, and Urdu.

A page that is already stored is not replaced. If one language on that page is still empty, that language is filled from the catalog. Text already saved in the admin CMS screen is kept. If the Super Admin step did not find or create an Admin user, no CMS page is inserted.

| **Type** | **Page**             |
|----------|----------------------|
| 1        | Privacy Policy       |
| 2        | Terms and Conditions |
| 3        | End-user license     |

# **6. Countries, states, and cities**

The address lists are loaded from the seed files that ship with the API. Countries are loaded first, then states, then cities. The original ids are kept, so a state still points at its country and a city still points at its state.

Each collection is loaded only when it is empty. If a collection already has one row, that whole collection is left as it is. A half-imported city list is not topped up on the next start. Delete the rows in that collection first if a full reload is required.

| **Collection** | **Rows** | **Loaded when**                   |
|----------------|----------|-----------------------------------|
| Countries      | 250      | The countries collection is empty |
| States         | 5,084    | The states collection is empty    |
| Cities         | 150,573  | The cities collection is empty    |

# **7. What waits until a screen is opened**

These lists are not inserted when the database is created. They appear the first time that screen is opened, and only when that list is still empty. Opening the screen again does not add a second copy.

Incident types are one list for every company. The first time the Admin opens Incident Types, and the list is empty, four types are created: Theft, Injury, Fire, and Other. Each title is stored in English, Hindi, Arabic, and Urdu.

Penalty options are also one list for every company. The first time the penalty option list is opened, the options below are created. Amounts are in KD. Others has no preset amount. The same open also removes the older defaults Late Arrival, Uniform Violation, Misconduct, and Other when those exact English titles are present. A title that is already stored is left in place.

Asset categories belong to one company. The first time that company opens Categories, and that company has none, five categories are created: Uniform, Equipment, Device, Vehicle, and Other. Another company gets its own five the first time it opens the screen.

Delivery types also belong to one company. The first time that company uses deliveries, and that company has none, two types are created: Parcel and Food. The titles are the same in English, Hindi, Arabic, and Urdu.

| **List**         | **When it is created**                               | **What is created**                                                              |
|------------------|------------------------------------------------------|----------------------------------------------------------------------------------|
| Incident types   | The Admin opens Incident Types and the list is empty | Theft, Injury, Fire, Other. One list for every company                           |
| Penalty options  | The penalty option list is opened                    | The 36 options in the table below. One list for every company. Amounts are in KD |
| Asset categories | A company opens Categories and that company has none | Uniform, Equipment, Device, Vehicle, Other                                       |
| Delivery types   | A company uses deliveries and that company has none  | Parcel and Food                                                                  |

| **Penalty option**                                                               | **Amount (KD)**                                      |
|----------------------------------------------------------------------------------|------------------------------------------------------|
| Absence without prior permission                                                 | 15                                                   |
| Security guard late for work                                                     | 10                                                   |
| The company's uniform is not clean                                               | 5                                                    |
| Not wearing the company uniform                                                  | 15                                                   |
| Lack of personal hygiene                                                         | 10                                                   |
| Eating in an area not designated for that purpose on the site                    | 10                                                   |
| Not wearing work ID                                                              | 5                                                    |
| Failure to carry out the supervisor's work orders                                | 10                                                   |
| Sleeping during working hours                                                    | 15                                                   |
| Gathering or assembling during working hours                                     | 50                                                   |
| Fight between individuals during working hours at the site                       | 50                                                   |
| Proving theft cases against the security guard                                   | 250                                                  |
| Misuse of wireless communication devices                                         | 20                                                   |
| Using the phone during working hours                                             | 10                                                   |
| Leaving the workplace                                                            | 15                                                   |
| Speaking inappropriately to the supervisor or site administration                | 30                                                   |
| Smoking while working in undesignated areas                                      | 10                                                   |
| Tampering with attendance and departure records                                  | 100                                                  |
| Failure to comply with security and safety procedures                            | 25                                                   |
| Failure to report the receipt of deposits on the site at the same time           | 25                                                   |
| Failure to notify the company in the event of any incident at the site           | 50                                                   |
| Lack of cleanliness in the accommodation for each individual                     | 10                                                   |
| A fight broke out among the security personnel at the residence                  | 50                                                   |
| Disturbing colleagues inside company vehicles during transport                   | 10                                                   |
| Smoking inside company vehicles                                                  | 20                                                   |
| Damage to any part of the company's vehicles                                     | 50                                                   |
| Damaging any part of the company housing                                         | 50                                                   |
| Eating in company vehicles                                                       | 20                                                   |
| Disturbing roommates                                                             | 20                                                   |
| Failure to follow the instructions of the housing supervisor                     | 30                                                   |
| Contacting the site administration and transferring information from the company | 100                                                  |
| Requesting any personal requests from the site administration                    | 100                                                  |
| Failure to adhere to the etiquette of dialogue with website visitors             | 30                                                   |
| Interfering in matters outside your job description                              | 20                                                   |
| Violating public rules, morals, customs and traditions                           | 20                                                   |
| Others                                                                           | No preset amount. Entered when the penalty is issued |

# **8. What a new database does not create**

The start does not create a company, a package, a site, a site supervisor, an employee, or a company role. It does not create company settings, schedules, attendance, or any record that belongs to one company. Those are added from the panels after the Super Admin signs in.

| **Not created at start**            | **How it is added**                                                                                        |
|-------------------------------------|------------------------------------------------------------------------------------------------------------|
| Company and package                 | From the Admin panel, after the Super Admin signs in                                                       |
| Company role and its permissions    | From the company panel. The permission list is already there                                               |
| Site, Site Supervisor, and Employee | From the company panel                                                                                     |
| Company settings                    | From the company settings screen. Defaults such as reminder times are stored when those settings are saved |

# **9. Scheduled jobs**

When NODE_ENV is production or staging, the same start also turns on the scheduled jobs. A local or development start does not turn them on. These jobs look at records that already exist. They do not fill a new database.

| **Job**                                                | **What it watches**                        |
|--------------------------------------------------------|--------------------------------------------|
| Auto checkout                                          | Open attendance that should be checked out |
| Daily attendance                                       | The day's attendance rows                  |
| Salary calculation                                     | Payroll calculation                        |
| Selfie reminder                                        | Selfie slots                               |
| Peer verification                                      | Pending peer verification                  |
| Task scheduler and task reminder                       | Tasks                                      |
| Complaint escalation                                   | Open complaints                            |
| Support ticket reminder                                | Open support tickets                       |
| Incident reminder                                      | Open incident reports                      |
| Delivery reminder                                      | Open deliveries                            |
| Leave reminder, leave escalation, and leave year reset | Leave requests                             |
| Attendance approval escalation                         | Attendance waiting for approval            |
| Profile update request                                 | Profile update requests                    |
| Guard document expiry                                  | Guard documents                            |
| Expired token cleanup                                  | Expired push tokens                        |

**Security SaaS**

**Project Panels**

**This project has 5 panels.**

A panel is the place a person signs in and works. User types are stored as numbers in UserType (security-saas-backend/src/utils/enum.ts).

**1. Admin panel**

**Who:** Platform owner (ADMIN = 1).

**Also signs in here:** Sub Admin (SUB_ADMIN = 2). A Sub Admin is staff of the platform. The Admin creates roles and turns permission modules on or off for that Sub Admin. A Sub Admin cannot approve another Sub Admin’s account-delete request.

**What this panel is for:** Run the whole product. Companies are customers of this panel.

**Main work**

- Companies - (create and review security companies, and open a company’s guards and sites)

- Packages and package revenue

- SOS -alerts across the platform

- Roles and Sub Admin accounts

- Account delete requests for companies and Sub Admins

- News, announcements, and policies

- Send notification and send email

- Notes (Admin, Company, Site Management, Site Supervisor, Employee)

- Support tickets and chat

- Feedback from Sub Admin, Company, Site, and Employee

- Masters - including incident types

- Common settings

# **2. Company panel**

**Who:** A security Security Company (COMPANY = 3).

**Also signs in here:** Company Role (COMPANY_ROLE = 4). These are Company Role such as CEO, HR, Finance, Sales, Operations, and Technical Support. They stay COMPANY_ROLE. A department is a role template with permissions, not a new user type. The owner sees every company module. A Company Role user sees only the modules on their role.

**What this panel is for:** Run one security company: people, sites, shifts, pay, and field issues.

**Main work**

- Sites- Site Management accounts and Site Supervisor accounts

- Employees -(guards) and employee types

- Scheduling: shifts, instructions, schedules, and workforce availability

- Leave - Leave policies and leave requests

- Attendance, attendance approval, and manual entry

- Payroll

- Penalties - add penalty and penalty options

- Assets and asset categories

- Tasks and task penalties

- Visitors

- deliveries

- Incident reports (employee, site management, site supervisor)

- Complaints, SOS, missed selfie actions, and peer verification

- Profile update requests and account delete requests

- Company roles and permissions

- Support tickets, chat, notes, news, announcements, and policies

- Settings: holidays, common settings, selfie reminders, and attendance grace

# **3. Site Management panel (Client Company)**

**Who:** The manager of one site (SITE_MANAGEMENT = 6). The company creates this account and assigns it to a site.

**What this panel is for:** This panel is mainly for viewing everything in that company at the assigned site. The user looks through the site’s day-to-day activity, including employees, attendance, tasks, and reports, and stays within that site.

**Main work**

- Employees (guards) on the site

- Site Supervisors on the site

- Scheduling: shifts, instructions, and the schedule list

- Leave

- Attendance,attendance approval, and manual entry

- Peer verification and missed selfie actions

- Penalties

- Assets

- Tasks and task penalties

- Visitors and deliveries

- Incident reports and complaints (employee, site management, site supervisor)

- SOS

- Notes, profile update requests, support tickets, and chat

- News, announcements, and policies (read what the company assigned)

# **4. Site Supervisor panel**

Who: A supervisor posted at a site (SITE_SUPERVISOR = 8). The company created this account. Site Management can see the supervisors on its site.

Where they work: The mobile app. The bottom bar is Home, Tasks, Shift, and Settings.

What this panel is for: Run the assigned site from the phone. The supervisor also keeps their own check-in, schedule, and leave.

Home:

- Active SOS alerts

- Own check-in. Selfie verification is skipped for this user

- Today’s running schedule

- Total employees

- Shortcuts: Tasks, Task penalties, Leave, Visitors, Delivery, Shifts, and Assign guard

Profile menu:

- Employees

- Shifts, instructions, and assign guard (scheduling)

- Leave

- Attendance: own attendance, employee attendance, attendance approval, and manual entry

- Missed selfie actions, penalties, and peer verification

- Assets, delivery, visitors, and tasks (task list and task penalties)

- Incident reports

- Complaints: the supervisor’s own complaints, and employee complaints assigned to them

- SOS and SOS history

- Employee notes

- Profile update requests and account delete requests

- Payslips

Settings: two-factor authentication, My news, My announcements, My policy, chat, language, change password, theme, support, feedback, and legal. SOS can be sent without a check-in.

# **5. Guard panel (Employee)**

Who: A field employee / security guard (GUARD = 5). The company creates the employee. Site Management and the Site Supervisor work with the guards on the site.

Where they work: The same mobile app. The bottom bar is Home, Tasks, Shift, and Settings. There is no Admin, Company, or Site web login for this user.

What this panel is for: The person on duty. They check in, follow the day’s schedule, and complete their own tasks.

Home:

- SOS alerts sent by Site Supervisor and Site Management

- Check-in with selfie verification

- Tasks and logs

- Apply leave

- Visitor log

- Today’s schedule

Profile menu:

- Attendance

- Peer verification

- Penalties

- Leave

- Complaints

- Incident reports

- Delivery, assets, and visitors

- SOS and SOS history

- Payslips

- Notes

Settings: two-factor authentication, My news, My announcements, My policy, chat, language, change password, theme, support, feedback, and legal. Leave policy appears when the company has made it visible. SOS can be sent only after check-in.

# **MAHAM – Application Access Details**

## **1. Admin Panel (Web)**

- **Login URL:** [**<u>https://maham.solutions/en/admin/auth/login</u>**](https://maham.solutions/en/admin/auth/login)

- **Email: saas@admin.com**

- **Password: [removed; see backend/src/server.ts and change it after the first sign-in]**

## **2. Company Portal (Web + Mobile App)**

- **Login URL:** [**<u>https://maham.solutions/en/company/auth/login</u>**](https://maham.solutions/en/company/auth/login)

## **3. Site Management / Client Company (Web)**

- **Login URL:** [**<u>https://maham.solutions/en/site/auth/login</u>**](https://maham.solutions/en/site/auth/login)

## **4. Site Supervisor (Mobile App)**

## **5. Guard (Mobile App)**

# **Language support**

The product can be used in English, Arabic, Hindi, and Urdu. Menus, buttons, labels, and messages follow the language the person picks. A round button in the top bar shows the current code: EN, AR, HI, or UR. It lists English, Arabic, Hindi, and Urdu. A check mark sits on the language in use.

Arabic and Urdu read from right to left. The page, the menus, and this language list flip to match. English and Hindi stay left to right.

**1. Where you change it**

- **Web, after sign-in.** The round language button sits in the top bar, beside the notification bell, on the Admin, Company, and Site panels. Choosing a language reloads that page in the new language. The address starts with /en, /ar, /hi, or /ur.

- **Web, before sign-in.** The same button is on sign-in, forgot password, the one-time code screen, reset password, and the authenticator screen.

## **2. What the choice changes**

- **Screen text.** Menus, buttons, labels, empty states, and validation messages follow the chosen language.

- **Direction.** Arabic and Urdu turn the layout right to left. English and Hindi stay left to right.

- **Dates.** Dates and times on the screen follow that language.

- **What is remembered.** On the web the choice is kept for that panel for one year, and it is saved on the person’s account. On the phone it is kept on the device and saved on the account. Notifications and push messages use the language on the account. When a message has no text in that language, English is used. An unknown language code in the address opens English.

## **3. Writing that is stored in each language**

Some records are written once in each language. The reader sees the copy that matches their language. When that copy is empty, they see the English copy.

- **Leave policy.** Paid, unpaid, comp off, and floater text, when the company writes it in each language.

- **Legal pages.** Privacy policy, terms, and the end-user license. Each language has its own text.

- **News, announcements, and company policy.** Title and description are stored per language.

- **Penalty option names.** The label is stored per language, and the list shows the label for the reader’s language.

A note typed once stays in the language it was typed in. That covers an SOS message, an incident note, a chat message, and a person’s name. Changing the screen language leaves that text as it was written.

## **4. Who it applies to**

- **Every web user.** Admin, Sub Admin, Company, Company Role, Site Management, and Site Supervisor can switch from the top bar.

- **Public pages.** Privacy policy, terms, the end-user license, and a visitor pass use the language in the address.

The language choice changes the screen and the language stored for that person’s notifications. Permissions, company, and site stay as they were.

# **Admin Panel – Company Accounts and Packages**

## **1. Company Account Management**

A company is a customer of the platform. The Admin creates the Security Company account. The owner can then log in to the Company Panel and manage sites, employees, and daily operations.

### **1.1 Create Company Account**

The Admin must enter the following information when creating a new company account:

1.  **Owner Name**

    - The name of the person who owns the company login account.

2.  **Company Name**

    - The security company's name displayed throughout the product.

3.  **Email Address**

    - Used as the company's login email.

    - Must be unique across the platform.

4.  **Password**

    - Set by the Admin.

    - Must contain 8 to 20 characters.

    - Must include:

      - At least one uppercase letter.

      - At least one lowercase letter.

      - At least one number.

      - At least one special character.

5.  **Mobile Number**

    - Must be a valid phone number.

    - Must be unique across the platform.

6.  **Package**

    - Required field.

    - The Admin must select one existing package.

7.  **Attendance Timezone**

    - Required field.

    - Used to determine attendance dates and times.

    - Cannot be changed after the company account is created.

8.  **Expiry Date**

    - Required field.

    - Must be a future date.

    - The company can access the product until the end of the selected expiry date.

9.  **Profile Image**

    - Optional field.

### **1.2 Company Account Creation Process**

When the Admin successfully creates a company account, the system performs the following actions:

1.  Creates a Company User account using the provided owner details.

2.  Assigns the selected package to the company.

3.  Copies the package's Employee Limit and Site Limit into the company account.

4.  Creates a Package Summary record containing the package amount.

    - This amount is used in the Admin Dashboard revenue chart.

    - It represents the recorded package value, not an actual collected payment.

5.  Sends an email to the company containing the login email and password.

6.  Automatically creates the following default company roles:

    - CEO

    - HR

    - Finance

    - Operations Manager

    - General Manager

    - Supervisor

    - Technical Team

    - Engineering Team

    - Others

7.  Assigns Dashboard access to each default role.

    - The Security Company can subsequently assign employees to these roles and configure additional permissions.

8.  Creates the default Attendance Day setting.

9.  Creates the default Weekly Availability setting.

### **1.3 Company Account Management**

After creating a company, the Admin can open the company details from the Company List.

The Admin can:

- View company information.

- View the company's guards and employees.

- View the company's sites.

- Edit company details.

- Review the assigned package and expiry date.

- Delete the company account.

**Package and Expiry Date Editing Rules:**

- If the company's current expiry date is still in the future, the assigned package and expiry date remain locked.

- Once the package has expired, the Admin can assign a new package and set a new expiry date.

**Company Deletion:**

When the Admin deletes a company:

- The company account is removed from active use.

- All users associated with the company are removed from active use.

- All associated users are signed out.

- Tasks associated with the company are marked as inactive.

## **1. Package Management**

A package is a subscription plan defined by the Admin before assigning it to a company.

The Admin can create multiple packages with different pricing and usage limits.

All package amounts are displayed in KWD (Kuwaiti Dinar).

### **1.1 Create Package**

The Admin Package form contains the following four fields:

1.  **Title**

    - The name of the package.

    - Example: Basic, Premium, Enterprise.

    - Must be unique.

    - Minimum length: 2 characters.

    - Maximum length: 50 characters.

2.  **Amount**

    - The price of the package.

    - Must be greater than zero.

    - The system stores the entered amount but does not automatically charge the company.

3.  **Employee Limit (Guard Limit)**

    - Defines the maximum number of active employees a company can have.

    - Must be a whole number greater than zero.

4.  **Site Limit**

    - Defines the maximum number of active Site Management accounts a company can have.

    - Must be a whole number greater than zero.

### **1.2 Package List**

The Admin Package List displays the following information:

- Package Title

- Package Amount

- Employee Limit

- Site Limit

The Admin can perform the following actions:

- Add a new package.

- Edit an existing package.

- Delete an existing package.

**Package Deletion:**

- Deleting a package hides it from the active package list.

- The original package record is not permanently deleted.

- Existing company records and historical package summaries remain unaffected.

## **2. Package Assignment and Usage Rules**

There is no online checkout or automatic subscription purchase process.

The Admin creates a package and assigns it to a company while setting the company's expiry date.

### **2.1 Package Access and Expiry Rules**

The following users can access the product only while their associated company is active and its expiry date has not passed:

- Security Company

- Company Role

- Site Management Users

- Site Supervisors

- Employees / Guards

**When the Package Expires:**

- All associated company users are blocked from accessing the product.

- Company users receive a message indicating that their package has expired.

- Employees and site users are instructed to contact their company.

- Admin Panel access remains unaffected by the company's expiry date.

### **2.2 Employee Limit Validation**

When a company attempts to add a new employee, the system checks the number of currently active employees.

**Validation Rule:**

- If the active employee count is below the assigned Employee Limit, the company can add another employee.

- If the active employee count has already reached the Employee Limit, the system prevents the creation of additional employees.

### **2.3 Site Limit Validation**

When a company attempts to add a new site, the system checks the number of active Site Management accounts.

**Validation Rule:**

- If the active Site Management account count is below the assigned Site Limit, the company can add another site.

- If the active Site Management account count has already reached the Site Limit, the system prevents the creation of additional Site Management accounts.

**Important:**

- The Site Limit applies only to Site Management accounts.

- Site Supervisors are not counted against the Site Limit.

# **Leave Management – Requirements & Workflow**

## **1. Overview**

Leave management is a company-level process. The company defines leave policies, assigns them to guards or site supervisors, and manages leave requests.

A leave request can cover one or more days. Each day can be classified as:

- Full Day

- First Half

- Second Half

A half-day leave is counted as **0.5 days** against the person's leave balance.

### **General Rules**

- The Admin Panel does not manage leave.

- Site Management can view leave records for its assigned site.

- Site Management cannot apply for leave or approve/reject leave requests.

- A person must have an active leave policy assigned before applying for leave.

## **2. Leave Policy Management**

The company creates and manages leave policies from the Company Panel.

Company Role can create or manage policies only if their assigned role includes the **Leave Policy Permission**.

### **2.1 Policy Details**

The company must enter the following information when creating a policy:

- **Policy Name:** Name displayed when the policy is assigned.

- **Applicable To:** Guards, Site Supervisors, or both.

  - A guard policy can be assigned to a guard.

  - A site supervisor policy can be assigned to a site supervisor.

- **Leave Year:** The company can select:

  - Calendar Year

  - Financial Year

  - Anniversary of Joining Date

For a financial year, the company must define the start and end dates. The selected leave year determines when the yearly leave balance resets.

### **2.2 Leave Types Within a Policy**

A leave policy must contain one or more leave types. Each leave type can be either **Paid** or **Unpaid**.

Each leave type includes:

1.  **Leave Name and Code**

    - Leave name.

    - Code must contain letters only.

    - Maximum length: 10 characters.

    - Code is stored in capital letters.

2.  **Days Per Year**

    - Number of days allowed for this leave type during the leave year.

    - Minimum: 1 day.

    - Maximum: 365 days.

3.  **Eligible After Joining**

    - Number of days after the joining date before the person becomes eligible to use this leave type.

    - Zero means the leave can be used from the joining date.

    - This rule applies to all leave applications, including applications submitted by the company or a site supervisor.

4.  **Carry Forward**

    - Maximum number of unused leave days that can be carried forward to the next leave year.

5.  **Medical Document Required**

    - If enabled, a person applying for their own leave must attach a medical document.

    - This document is not required when leave is applied for by the company or a site supervisor.

6.  **Advance Notice**

    - If enabled, the policy defines how many days in advance a leave request must be submitted based on the requested leave duration.

    - Example:

      - Half-day leave: 3 days' advance notice.

      - One-day leave: 5 days' advance notice.

    - For longer requests, the highest matching notice rule applies.

    - This rule is enforced when a person applies for themselves.

    - It is not enforced when the company or a site supervisor applies on their behalf.

### **2.3 Policy Visibility**

- The leave policy is selected through the Guard form or Site Supervisor form.

- Switching an existing policy requires a separate policy-change confirmation process.

- Guards and site supervisors can view their assigned leave policy in the app only when the company enables **Guard Leave Policy Visible** in Company Settings.

- The company can always view the assigned policy.

## **3. Assigning a Leave Policy When Adding a Person**

The leave policy field is mandatory when adding a guard or site supervisor.

The company selects the policy during account creation. After saving, the selected policy is assigned to that person.

### **3.1 Policy Eligibility**

- **Guard:** The selected policy must apply to Guards or to both Guards and Site Supervisors.

- **Site Supervisor:** The selected policy must apply to Site Supervisors or to both.

The selected policy must contain at least one active leave type.

### **3.2 Initial Leave Balance**

When a policy is assigned:

- Each leave type starts with its full annual leave allowance.

- Taken leave days start at zero.

- The person can apply for leave using the assigned balance.

### **3.3 Assigning a Policy Later**

If a person was created without a leave policy, the company can assign one later through the Edit form.

- The assigned policy's full leave balance is copied to the person.

- Taken leave days start at zero.

- Policy assignment is not allowed while any leave request is pending a company decision.

## **4. Changing an Existing Leave Policy**

The existing policy cannot be changed directly through the Edit form.

The company must use the separate **Change Leave Policy** process. This process applies to both guards and site supervisors.

### **4.1 Conditions for Changing a Policy**

- Policy change is not allowed while any leave request is pending with the company.

- All pending requests must first be approved, rejected, or canceled.

### **4.2 Policy Review Screen**

Before confirming the change, the company reviews the following:

**Current Policy**

- Current leave types.

- Number of days already taken for each leave type.

- Remaining balance for each leave type.

**New Policy**

- Leave types available in the new policy.

- Annual days allowed for each leave type are displayed.

- The company enters the number of days to assign to the person.

- The assigned number can be lower than the policy allowance but cannot exceed the allowed days.

- Taken days under the new policy start at zero.

- Leave days already taken under the old policy are not transferred.

**Removed Leave Types**

- Leave types available only in the old policy are listed as removed.

- These leave types are not included in the new leave balance.

### **4.3 What Happens After Confirmation**

- The old leave balance is closed.

- The new balance starts from the current date and continues until the end of the new policy's leave year.

- Future leave applications use the new leave types and the balances entered by the company.

- Previously approved leave under the old policy remains in the leave history.

- Previously approved leave is marked as **Policy Changed**.

- Such leave records cannot be edited or canceled.

## **5. Who Can Apply for Leave?**

The following users can apply for leave:

### **5.1 Guard – Self Application**

- A guard can apply for their own leave through the mobile app.

- The guard must have an assigned active leave policy.

### **5.2 Site Supervisor – Self Application**

- A site supervisor can apply for their own leave through the mobile app.

- They can also apply through their own leave screen on the web.

- Another site supervisor does not approve this leave.

### **5.3 Site Supervisor – Applying for a Guard**

A site supervisor can apply for leave on behalf of a guard only when:

- The guard is scheduled at a site assigned to that supervisor.

- The requested leave dates fall within the guard's schedule at that site.

### **5.4 Company – Applying for a Guard or Site Supervisor**

The company can apply for leave on behalf of a guard or site supervisor.

- The Security Company can always perform this action.

- Company Role must have both:

  - Leave List Permission

  - Add Leave Permission

- The person must belong to the same company.

- The allowed date range is from one month in the past to three months in the future.

- Leave applied by the company is approved immediately when saved.

### **5.5 Restrictions**

- Site Management cannot apply for leave.

- Admin cannot apply for leave.

- A guard cannot apply for leave on behalf of another person.

- A site supervisor cannot apply for leave on behalf of another site supervisor.

## **6. Validation Rules for Every Leave Application**

Every leave application must pass the following checks:

1.  **Working Day Validation**

    - At least one actual working day must remain in the requested dates.

    - Company holidays and the person's weekly off days are excluded.

    - If all selected days are holidays or weekly off days, the request is rejected.

2.  **Duplicate Leave Validation**

    - The same date cannot be entered more than once.

    - A date that already has pending or approved leave cannot be requested again.

3.  **Joining Date Validation**

    - Leave cannot be applied for any date before the person's joining date.

4.  **Salary Release Validation**

    - Leave is not allowed for a month whose salary has already been released.

5.  **Leave Balance Validation**

    - The selected leave type must have sufficient remaining days.

    - Leave days are deducted from the available balance as soon as the request is saved, even if the request is still pending.

    - If the company rejects or the request is canceled, the deducted days are returned to the balance.

## **7. Leave Approval Workflow**

A standard leave request has two steps:

1.  Site-level review.

2.  Company-level decision.

The site-level step is only a review. The final approval or rejection is always made by the company.

### **7.1 Guard Applies for Their Own Leave**

The system checks the guard's schedule for the requested leave dates.

If a site assigned to the guard has an active site supervisor, the request is sent to that supervisor for review. The supervisor receives a notification.

**If the Supervisor Approves:**

- The leave is not finally approved.

- The request moves to the company for the final decision.

- The company is notified that the site has approved the request and company review is required.

- The supervisor can take action only once.

**If the Supervisor Rejects:**

- A rejection reason is recorded.

- The request is not finally rejected.

- The request moves to the company.

- The company is notified that the site has rejected the request.

- The company can still approve or reject the request.

**If No Supervisor Is Available:**

- If no supervisor covers the requested dates, the site review step is skipped.

- The request is immediately escalated to the company.

**Automatic Escalation:**

- If the request remains pending with the supervisor beyond the company's configured threshold, it is automatically escalated to the company.

- The default threshold is 48 hours.

- The company can change this threshold in Company Settings.

- After escalation, the supervisor can no longer approve or reject the request.

- The company receives a notification.

### **7.2 Site Supervisor Applies for Their Own Leave**

- No other supervisor review is required.

- The site review step is considered completed when the request is created.

- The request goes directly to the company.

- The Security Company or Company Role with **Leave Status Permission** can approve or reject it.

### **7.3 Company-Level Decision**

The company can take action only after the site review has been approved, rejected, or escalated.

**Who Can Decide?**

- Security Company can always approve or reject.

- Company Role must have **Leave Status Permission**.

- The company can also approve or reject multiple requests together.

**If the Company Approves:**

- The approval is final.

- Leave dates up to the current date are marked as leave in attendance.

- Future leave dates are marked when those dates arrive.

- Open tasks on approved leave dates are skipped.

- The salary record for the relevant month is flagged so the leave can be considered during payroll processing.

- The person is notified.

**If the Company Rejects:**

- The rejection is final.

- Previously deducted leave days are returned to the person's balance.

- Attendance is not marked as leave.

- A rejection reason is stored.

- The person is notified.

### **7.4 Company Reminder**

- While a request is waiting for the company decision, reminders are sent according to the company's configured reminder interval.

- Default reminder interval: 24 hours.

### **7.5 Active Account Requirement**

The person must remain active.

Leave requests for inactive or deleted persons cannot be approved or rejected.

## **8. Leave Applied on Behalf of a Guard**

Leave for a guard can be applied by:

- The company.

- A site supervisor assigned to the guard's site.

### **8.1 Site Supervisor Applies for a Guard**

The following conditions apply:

- The guard must be scheduled at a site assigned to the supervisor.

- The requested leave dates must fall within that schedule.

- The supervisor's site approval is recorded immediately.

- The request then moves to the company for the final decision.

Additional rules:

- Medical documents are not required.

- Advance notice is not required.

- The leave type's joining-date eligibility rule still applies.

- Leave days are deducted when the request is saved.

- Company approval or rejection remains the final step.

### **8.2 Company Applies for a Guard**

The Security Company or Company Role with **Add Leave Permission** can apply for a guard.

The company selects:

- Guard.

- Leave type.

The request is saved as already approved by the company.

Additional rules:

- No supervisor review is required.

- No second approval is required.

- Attendance is updated immediately.

- The salary record is flagged immediately.

- Medical documents are not required.

- Advance notice is not required.

- The joining-date eligibility rule still applies.

- Leave days are deducted when the request is saved.

## **9. Leave Applied on Behalf of a Site Supervisor**

Only the company can apply for leave on behalf of a site supervisor.

The Security Company or Company Role with **Add Leave Permission** selects:

- Site Supervisor.

- Leave type from a policy applicable to site supervisors.

The request is saved as already approved.

Additional rules:

- No supervisor review is required.

- Attendance is updated immediately.

- The salary record is flagged immediately.

- Medical documents are not required.

- Advance notice is not required.

- The joining-date eligibility rule still applies.

- Leave before the supervisor's joining date is not allowed.

- Leave is not allowed for a month whose salary has already been released.

**Important:** When a site supervisor applies for their own leave, the request is not automatically approved. It goes to the company for approval or rejection.

## **10. Leave Cancellation and Editing**

### **10.1 Leave Cancellation**

Cancellation is allowed only when every leave date is on or after the first day of the previous month.

When leave is canceled:

- The deducted leave days are returned to the balance.

- If the leave was already approved, the attendance leave marking is cleared.

- The salary flag is updated.

**Who Can Cancel?**

- **Guard:** Can cancel only their own leave.

- **Site Supervisor:** Can cancel only their own leave.

- **Company:** The Security Company or Company Role with **Leave Update Permission** can cancel leave for a guard or site supervisor belonging to that company.

Additional cancellation rules:

- The company cannot cancel leave when the salary for those dates has already been released.

- Leave that was approved and later marked as **Policy Changed** cannot be canceled.

### **10.2 Leave Editing**

A leave request can be edited only when:

- The leave start date has not yet arrived.

- The request is not rejected.

- The request is not canceled.

- The request is not marked as Policy Changed.

**Who Can Edit?**

- **Guard:** Can edit their own leave request.

- **Site Supervisor:** Can edit their own leave request and a guard leave request they originally applied for.

- **Company:** Can edit leave requests within its company.

- Company Role must have **Leave Update Permission**.

## **11. Panel-Wise Access and Permissions**

### **11.1 Company Panel**

The Company Panel provides complete leave management functionality, including:

- Create and manage leave policies.

- View leave lists for guards and site supervisors.

- Apply leave on behalf of guards and site supervisors.

- Approve and reject leave requests.

- Approve or reject multiple requests together.

- Edit leave requests.

- Cancel leave requests.

- Export leave records.

**Filters Available:**

- Date.

- Status.

- Site review step.

- Company decision step.

Company Role can access each action only when their assigned role includes the corresponding leave permission.

### **11.2 Site Supervisor**

The site supervisor can:

- View their own leave through the mobile app.

- View guard leave requests for assigned sites.

- View the guard leave list.

- Approve or reject the site-level review.

- Apply for leave on behalf of a guard scheduled at an assigned site.

- Export the leave list they are permitted to access.

### **11.3 Guard**

The guard can use the mobile app to:

- Apply for their own leave.

- View their leave list.

- Open leave request details.

- Cancel their own leave when the cancellation rules allow it.

The leave policy screen is visible only when the company enables **Guard Leave Policy Visible** in Company Settings.

### **11.4 Site Management Panel**

Site Management can:

- View the leave list for its site.

- Open leave request details.

- Export the leave list.

Additional rules:

- Pending request counts are hidden when the screen is view-only.

- Site Management cannot apply for leave.

- Site Management cannot approve or reject leave.

- Site Management cannot cancel leave.

### **11.5 Admin Panel**

- The Admin Panel does not manage leave.

- No leave policy or leave approval functionality is available in the Admin Panel.

## **12. Summary of Leave Management Responsibilities**

| **User / Panel** | **Main Responsibilities**                                                                         |
|------------------|---------------------------------------------------------------------------------------------------|
| Admin            | No leave management access                                                                        |
| Security Company | Create policies, assign policies, apply leave, approve/reject, edit, cancel and export            |
| Company Role     | Perform leave actions according to assigned permissions                                           |
| Site Supervisor  | Apply for own leave, review guard leave, apply for scheduled guards and export accessible records |
| Guard            | Apply for own leave, view details and cancel when allowed                                         |
| Site Management  | View and export leave records for its site only                                                   |

## **13. Important Business Rules**

1.  An active leave policy is required before a person can apply for leave.

2.  Leave balance is deducted when the request is saved, not when it is finally approved.

3.  The company always makes the final approval or rejection decision for self-applied leave.

4.  Site-level review does not represent final approval or rejection.

5.  Leave applied by the company is approved immediately when saved.

6.  Leave applied by a site supervisor on behalf of a guard still requires company approval.

7.  Leave applied by the company on behalf of a site supervisor is approved immediately.

8.  Medical documents and advance notice rules apply only to self-applied leave.

9.  Joining-date eligibility rules apply to all leave applications.

10. Leave cannot be applied for a month whose salary has already been released.

11. Admin and Site Management do not have leave approval responsibilities.

# **Site Management and Site Supervisor – Create & Workflow**

## **1. Overview**

A **Site Management Account** represents one physical site. It includes a login account and site details such as name, address, map location, and check-in radius.

A **Site Supervisor** is an individual whom the company assigns to one or more Site Management accounts.

Both Site Management accounts and Site Supervisors are created by the company.

### **General Rules**

- Only the Security Company or authorized Company Role can create Site Management accounts and Site Supervisors.

- Admin, Sub Admin, Site Management, Site Supervisor, and Guard cannot create either account.

- Creating a Site Management account or Site Supervisor does not automatically schedule anyone.

- A guard becomes associated with a site when the company schedules the guard at that site and the guard scans the site's QR code.

## **2. Who Can Create Site Management Accounts and Site Supervisors?**

### **2.1 Security Company**

The Security Company can:

- Create Site Management accounts.

- Create Site Supervisors.

- Both account types must belong to the Security Company's company.

### **2.2 Company Role**

Company Role can create accounts only when their assigned role includes the required permissions.

**To create a Site Management account:**

- Site List Permission

- Site Add Permission

**To create a Site Supervisor:**

- Supervisor List Permission

- Supervisor Add Permission

### **2.3 Package and Site Limit Validation**

- Every new Site Management account counts toward the company's site limit.

- Site creation is not allowed if:

  - The company is inactive.

  - The company does not have an assigned package.

  - The package has expired.

  - The number of active sites has reached the package's site limit.

- Site Supervisors do not count toward the company's site limit.

## **3. Creating a Site Management Account**

The Security Company or authorized Company Role can create a Site Management account through the Company Panel.

### **3.1 Site Management Account Form Fields**

**1. Name**

- Required.

- Minimum length: 2 characters.

- Maximum length: 50 characters.

- Allowed characters: Letters, numbers, spaces, underscores, and hyphens.

**2. Email**

- Required.

- Maximum length: 100 characters.

- Must be unique across all users.

**3. Mobile Number**

- Required.

- Must be a valid phone number.

- Length: 8 to 20 characters.

- Must be unique across all users.

**4. Password**

- Required.

- Minimum length: 8 characters.

- Maximum length: 20 characters.

- Must contain:

  - At least one uppercase letter.

  - At least one lowercase letter.

  - At least one number.

  - At least one special character.

**5. Address**

- Required.

- Minimum length: 2 characters.

- Maximum length: 255 characters.

- Country is mandatory.

- State and city are optional.

**6. Map Location**

- Latitude is required.

- Longitude is required.

- Check-in radius is required.

- Radius is stored in kilometers.

- Minimum radius: 0.001 km.

- Maximum radius: 100 km.

The map location and check-in radius are used later to validate guard check-in.

### **3.2 What Happens After Creating the Account?**

Once the form is submitted successfully:

- A Site Management user account is created under the company.

- The address and map coordinates are stored against the same user account.

- A unique site QR key is generated for check-in.

- If QR generation fails during account creation, the Site Management account is still created.

- The QR code can be generated later.

**Welcome Email:**

- A welcome email is sent with the login details and password.

**Login Access:**

- Site Management can log in through the Site Management Web Panel.

- Site Management does not have access to the mobile app.

## **4. Creating a Site Supervisor**

The Security Company or authorized Company Role can create a Site Supervisor through the Company Panel.

### **4.1 Site Supervisor Form Fields**

**1. Name**

- Required.

- Minimum length: 2 characters.

- Maximum length: 50 characters.

- Allowed characters: Letters and spaces.

**2. Email or Mobile Number**

- At least one of the two fields is required.

- If an email is entered, it must be unique across all users.

- If a mobile number is entered, it must be unique across all users.

- A mobile number must be a valid phone number.

**3. Password**

- Required.

- Minimum length: 8 characters.

- Maximum length: 20 characters.

- Must contain:

  - At least one uppercase letter.

  - At least one lowercase letter.

  - At least one number.

  - At least one special character.

**4. Supervisor Number**

- Optional.

- Allowed characters: Letters, numbers, and hyphens.

- Maximum length: 30 characters.

- Must be unique within the company.

- If left empty, the system automatically generates a number in the format SS followed by 6 digits.

**5. Assigned Sites**

- At least one Site Management account must be selected.

- The selected site must belong to the same company.

- Only active Site Management accounts can be assigned.

- A single Site Supervisor can be assigned to multiple sites.

**6. Leave Policy**

- Required.

- The selected policy must apply to Site Supervisors or to both Guards and Site Supervisors.

- The policy must contain at least one active leave type.

**7. Personal Information  
**The following information is required:

- Gender.

- Date of Birth (must be in the past).

- Joining Date.

- Nationality.

- Address (minimum 2 characters and maximum 255 characters).

- Civil ID or Passport details.

**8. Civil ID / Passport Validation**

Civil ID:

- Required if Civil ID is selected.

- Must contain exactly 12 digits.

- Expiry date is required.

Passport:

- Required if Passport is selected.

- Must contain 5 to 20 letters or numbers.

- Expiry date is required.

**9. Optional Information**

The following fields are optional:

- Height: Up to 300 cm.

- Weight: Up to 500 kg.

- Qualification.

- Experience: 0 to 60 years.

- Driving Licence.

- Present Address.

- Profile Photo.

- Documents.

- Notes: Minimum 2 characters and maximum 255 characters.

**10. Week-Off Days**

- Days can be selected from Sunday through Saturday.

- Maximum allowed: 5 days.

- The same day cannot be selected more than once.

### **4.2 What Happens After Creating a Site Supervisor?**

Once the form is submitted successfully:

**Account and Profile Creation**

- A login user account and supervisor profile are created together.

- Assigned sites and supervisor number are saved.

- The Site Supervisor is linked to the selected sites.

**Leave Policy Assignment**

- The selected leave policy is copied to the Site Supervisor.

- Each active leave type starts with its full annual leave allowance.

- Taken leave days start at zero.

- Changing the leave policy later requires a separate confirmation process.

- During the policy-change process, the company manually enters the new leave-day balances.

**Payroll Creation**

- A payroll record is automatically created.

- Initial wages are set to zero.

- The company can update the salary details later.

**Welcome Email**

- If an email address was provided, a welcome email is sent with the login details and password.

**Login Access**

- The Site Supervisor can log in through Mobile App.

- The web panel displays the Site Supervisor menu.

## **5. Panel-Wise Access and Responsibilities**

### **5.1 Company Panel**

The Company Panel provides access to Site Management accounts and Site Supervisors through separate web menu sections.

**Security Company:**

- Can view the Site Management list.

- Can view the Site Supervisor list.

- Can create Site Management accounts.

- Can create Site Supervisors.

**Company Role:**

- Can view the Site Management list if their role includes Site List Permission.

- Can create Site Management accounts if their role also includes Site Add Permission.

- Can view the Site Supervisor list if their role includes Supervisor List Permission.

- Can create Site Supervisors if their role also includes Supervisor Add Permission.

### **5.2 Admin Panel**

- Admin can access a company's site list.

- Sub Admin can access a company's site list only when their role includes Company Site List Permission.

- Admin and Sub Admin cannot create Site Management accounts or Site Supervisors through the Admin Panel.

### **5.3 Site Management Panel**

Site Management has access through the web panel only.

It can:

- Manage its assigned site.

- View the Site Supervisors assigned to that site.

- Open and access its own site QR code.

It cannot:

- Create another Site Management account.

- Create a Site Supervisor.

### **5.4 Site Supervisor**

Site Supervisors have access through Mobile App.

They can work with the sites assigned to them.

A single Site Supervisor can be assigned to multiple sites.

They cannot:

- Create Site Management accounts.

- Create other Site Supervisors.

### **5.5 Guard**

- Guards cannot create Site Management accounts or Site Supervisors.

- Guard check-in uses the QR code generated for the assigned site.

- Check-in must take place within the configured check-in radius of that site's map location.

## **6. Summary of Permissions**

| **User / Panel** | **View Sites**                    | **Create Site**                       | **View Supervisors**            | **Create Supervisor**                             |
|------------------|-----------------------------------|---------------------------------------|---------------------------------|---------------------------------------------------|
| Security Company | Yes                               | Yes                                   | Yes                             | Yes                                               |
| Company Role     | With Site List Permission         | With Site List + Site Add Permissions | With Supervisor List Permission | With Supervisor List + Supervisor Add Permissions |
| Admin            | Yes                               | No                                    | No creation access              | No                                                |
| Sub Admin        | With Company Site List Permission | No                                    | No                              | No                                                |
| Site Management  | Own site                          | No                                    | Assigned supervisors            | No                                                |
| Site Supervisor  | Assigned sites                    | No                                    | No                              | No                                                |
| Guard            | Assigned site for check-in        | No                                    | No                              | No                                                |

## **7. Important Business Rules**

1.  A Site Management account represents exactly one site.

2.  A Site Supervisor can be assigned to one or more active sites belonging to the same company.

3.  Only the Security Company or authorized Company Role can create sites and supervisors.

4.  Every new active site counts toward the company's package site limit.

5.  Site Supervisors do not count toward the package site limit.

6.  Creating a site or supervisor does not automatically schedule a guard.

7.  A guard becomes associated with a site through scheduling and site QR check-in.

8.  Each Site Management account has its own address, map location, check-in radius, and site QR key.

9.  If QR generation fails during site creation, the account remains created and the QR can be generated later.

10. Site Management uses the web panel, while Site Supervisors can use the mobile app.

# **Employee Type and Employee – Requirements & Workflow**

## **1. Overview**

An **Employee Type** is a category created by the company to group employees. For example, Security Guard.

An **Employee** is a account created under the company.

The Employee Type must be created first. When adding an employee, the company must select one active Employee Type belonging to that company.

Both Employee Types and Employees are created through the Company Panel under the **Employee** menu.

### **General Rules**

- The Security Company can always create Employee Types and Employees.

- Company Role can create Employee Types only when their role includes:

  - Employee Type List Permission.

  - Employee Type Add Permission.

- Company Role can create Employees only when their role includes:

  - Employee List Permission.

  - Employee Add Permission.

- Admin, Sub Admin, Site Management, and Site Supervisor cannot create Employee Types or Employees.

## **2. Employee Type Management**

### **2.1 Navigation**

To create an Employee Type, follow this navigation:

**Company Panel → Employee → Employee Type → Add Employee Type**

### **2.2 Employee Type Form**

The form contains one field:

**Title**

- Required.

- Minimum length: 5 characters.

- Maximum length: 50 characters.

- Allowed characters: Letters and spaces only.

- The same title cannot be created more than once within the same company.

- Duplicate validation is case-insensitive. For example, Security Guard and SECURITY GUARD are treated as duplicates.

- Different companies can use the same Employee Type title.

### **2.3 What Happens After Saving?**

When the form is submitted:

- The Employee Type is saved under the company.

- The title and company association are stored.

- The status is set to Active.

- The new type appears in the Employee Type list.

- The new type becomes available in the Add Employee form.

### **2.4 Employee Type Restrictions**

- Inactive Employee Types cannot be selected when creating an employee.

- Employee Types belonging to another company cannot be selected.

- An Employee Type currently assigned to an active employee cannot be deactivated or deleted until that employee is no longer using it.

- There is no package limit on the number of Employee Types a company can create.

## **3. Employee Creation**

### **3.1 Navigation**

To create an employee, follow this navigation:

**Company Panel → Employee → Employee → Add Employee**

### **3.2 Package and Account Validation**

Before allowing employee creation, the system must validate:

- The company account must be active.

- The company must have an active package.

- The package must not have expired.

- The number of active employees must be below the package's employee limit.

**When the Employee Limit Is Reached:**

The system must refuse the Add Employee operation until one of the following happens:

- An existing employee is deactivated.

- An existing employee is deleted.

- The company's package employee limit is increased.

### **3.3 Required Existing Records**

Before creating an employee, the following records must already exist under the same company:

1.  **Employee Type:** Must be active.

2.  **Leave Policy:** Must belong to the company and contain at least one active leave type.

3.  **Site:** Must be an active Site Management account belonging to the company.

## **4. Employee Form – Required Fields**

### **4.1 Name**

- Required.

- Minimum length: 2 characters.

- Maximum length: 50 characters.

- Allowed characters: Letters and spaces only.

### **4.2 Email or Mobile Number**

- At least one of the two fields is required.

- Both fields can be entered.

**Email:**

- Maximum length: 100 characters.

- Must be a valid email address.

- Must be unique across all users.

**Mobile Number:**

- Must be a valid phone number according to its country code.

- Must be unique across all users.

### **4.3 Password**

- Required.

- Minimum length: 8 characters.

- Maximum length: 20 characters.

- Must contain:

  - At least one uppercase letter.

  - At least one lowercase letter.

  - At least one number.

  - At least one special character.

The employee uses this password to sign in.

### **4.4 Employee Type**

- Required.

- The company must select one active Employee Type.

- The selected Employee Type must belong to the same company.

### **4.5 Gender**

Required selection:

- Male

- Female

- Other

### **4.6 Date of Birth**

- Required.

- Must be a date in the past.

- The employee must be at least 18 years old.

- The form must prevent selecting a date that would make the employee younger than 18.

### **4.7 Join Date**

- Required.

- Represents the employee's official joining date.

- Stored according to the company's attendance timezone.

### **4.8 Site**

- Required.

- The employee must be assigned to a Site Management account.

- The selected site must be active and belong to the same company.

### **4.9 Nationality and Leave Policy**

**Nationality:**

- Required.

- Must be selected as a country.

**Leave Policy:**

- Required.

- Must belong to the same company.

- Must contain at least one active leave type.

### **4.10 Civil ID or Passport**

At least one of the following identification details is required.

**Civil ID:**

- Must contain exactly 12 digits.

- Expiry date is required when a Civil ID is entered.

**Passport:**

- Must contain 5 to 20 letters and numbers.

- Expiry date is required when a passport is entered.

**Expiry Date Validation:**

- The expiry date must be today or a future date.

### **4.11 Permanent Address**

The following fields are required:

- Country.

- Address Line.

**Address Line Validation:**

- Minimum length: 2 characters.

- Maximum length: 255 characters.

State and city are optional.

## **5. Employee Form – Optional Fields**

The following fields are optional.

### **5.1 Employee Number**

- Optional.

- Allowed characters: Letters, numbers, and hyphens.

- Maximum length: 30 characters.

- Must be unique within the company.

**Automatic Employee Number Generation:**

If the employee number is left empty, the system automatically generates a number in the following format:

EMP followed by 6 digits.

Example: EMP123456

The generated number must be unique within the company.

### **5.2 Height and Weight**

**Height:**

- Measured in centimetres.

- Maximum value allowed: 272 cm.

**Weight:**

- Measured in kilograms.

- Maximum value allowed: 500 kg.

### **5.3 Week-Off Days**

- The company can select up to 5 week-off days.

- Available days are Sunday through Saturday.

- The same day cannot be selected more than once.

### **5.4 Can Return Assets**

- Optional switch.

- When left at its initial form setting, the company's attendance setting is applied.

### **5.5 Driving Licence**

- Optional.

- Must contain 5 to 30 letters and numbers.

- If a licence number is entered, its expiry date must also be entered.

- The expiry date must be today or a future date.

### **5.6 Qualification**

- Optional.

- Minimum length: 2 characters.

- Maximum length: 100 characters.

### **5.7 Experience**

- Optional.

- Allowed range: 0 to 60 years.

### **5.8 Present Address**

- Optional.

- Can be entered manually.

- Can also be copied from the permanent address.

### **5.9 Notes**

- Optional.

- Minimum length: 2 characters.

- Maximum length: 255 characters.

### **5.10 Profile Photo and Documents**

**Profile Photo:**

- Optional.

- If uploaded, the photo must show exactly one face.

**Documents:**

- Optional.

- Maximum number of files: 5.

- Maximum file size: 5 MB per file.

- Supported formats:

  - PNG

  - JPG

  - WEBP

  - PDF

## **6. What Happens After Saving an Employee?**

### **6.1 Login Account**

An active employee user account is created under the company.

The login account stores:

- Name.

- Email.

- Mobile number.

- Password.

- Profile photo.

- Permanent address.

The employee can sign in using either the registered email or mobile number along with the entered password.

### **6.2 Employee Profile**

The employee profile stores:

- Employee Number.

- Employee Type.

- Gender.

- Date of Birth.

- Height.

- Weight.

- Join Date.

- Nationality.

- Civil ID.

- Passport.

- Driving Licence.

- Qualification.

- Experience.

- Assigned Site.

- Week-Off Days.

- Notes.

- Present Address.

- Can Return Assets setting.

The system also records the person who created the employee as the employee's creator.

### **6.3 Leave Assignment**

- A leave assignment is automatically created using the selected leave policy.

- Leave balances are copied from the active leave types in that policy.

### **6.4 Payroll Record**

- A payroll record is automatically created.

- Initial wages are set to zero.

- Bank details remain empty.

- Salary and bank details can be filled in later through the Payroll module.

### **6.5 Attendance Record**

Attendance creation depends on the employee's joining date.

- If the joining date is today or a future date in the company's timezone, a daily attendance row is created for the joining date.

- If the joining date is in the past, no attendance row is created through this employee creation process.

### **6.6 Welcome Email**

- If an email address is provided, the employee receives a welcome email.

- The email contains the company name and login password.

### **6.7 Scheduling**

- Creating an employee does not automatically create a schedule.

- The employee must be assigned a schedule separately through the **Scheduling** module.

## **7. Important Business Rules**

1.  Employee Types must be created before they can be assigned to employees.

2.  Employee Type titles must be unique within the company, regardless of letter capitalization.

3.  Different companies can create Employee Types with the same title.

4.  No package limit applies to the number of Employee Types.

5.  Employee creation is allowed only when the company is active and has a valid, unexpired package.

6.  The number of active employees cannot exceed the package employee limit.

7.  The selected site and leave policy must belong to the same company.

8.  The selected site must be active.

9.  The selected leave policy must contain at least one active leave type.

10. At least one identification document (Civil ID or Passport) is required.

11. Employee creation must save the login account, employee profile, leave assignment, and payroll record together.

12. If any required validation fails, nothing is saved.

13. Attendance creation depends on the joining date and the company's attendance timezone.

14. No employee schedule is created automatically. Scheduling is handled separately.

# **ATTENDANCE MODULE – REQUIREMENTS & WORKFLOW**

## **1. Overview**

Attendance is the daily record of a Guard or Site Supervisor working on an assigned schedule.

The person checks in and checks out through the mobile app. Each attendance punch is linked to:

- One schedule.

- One site.

- One shift.

### **1.1 Normal Attendance**

- When a person checks in and checks out within the allowed time, the attendance is saved automatically.

- The day remains marked as Present.

- No approval is required for an on-time check-in or normal checkout.

### **1.2 Late Check-in and Early Checkout**

- A late check-in or early checkout is also saved immediately.

- The system automatically creates an Attendance Approval request.

- The approval decision determines how the attendance day and salary are treated.

- The person is already on duty after checking in, or already checked out after checking out, even while the approval is pending.

### **1.3 Separate Attendance Modules**

The following are separate modules and must not be treated as part of the same approval process:

- Attendance Approval.

- Manual Attendance.

- Penalties List.

A day can have only one final action applied at a time. If a later action is accepted:

- The earlier action is removed from the attendance day.

- Any amount deducted by the earlier action is removed from the open salary.

- Only the latest accepted action applies.

## **2. Who Can Check In and Check Out?**

### **2.1 Guard**

- Can check in and check out through the mobile app.

- Can punch only against their own schedule.

- A photo is mandatory for both check-in and check-out.

- The photo is matched against the Guard's profile photo.

- The punch location must fall within that site's configured radius.

- If the Guard does not have a profile photo, the punch is refused.

- If the face does not match, the punch is refused.

### **2.2 Site Supervisor**

- Can check in and check out through the mobile app.

- Can punch only against their own schedule.

- A photo can be submitted and is stored with the attendance record.

- The punch location must fall within that site's configured radius.

- The photo is not matched against the profile photo.

- Submitting a photo is optional.

### **2.3 Users Who Cannot Check In or Check Out**

The following users cannot perform attendance punches:

- Site Management.

- Security Company.

- Company Role.

- Admin.

- Sub Admin.

**Duplicate Punch Validation:**

A second punch for the same person at the same moment is rejected.

## **3. Schedule Validation for Attendance**

Check-in is allowed only when the following conditions are satisfied:

- The schedule belongs to the person.

- The schedule is not deleted.

- The schedule is not cancelled.

- The schedule covers the current day in the company's timezone.

- The shift has a valid start time and end time.

### **3.1 Site Validation**

- The site assigned to the schedule is used for location validation.

- The punch location must fall within that site's configured radius.

### **3.2 Overnight Shift**

An overnight shift belongs to the calendar day on which the shift started.

Example:

- Shift: 23:00 to 07:00.

- The person can still check in after midnight.

- The attendance belongs to the previous day's schedule.

### **3.3 Multiple Punches on the Same Schedule**

- Only one open punch is allowed for a schedule within the shift.

- After checking out, the same person can check in again on the same schedule on the same day.

- This second check-in is always saved as a Late Check-in Approval request, even if it falls within the normal on-time window.

## **4. Check-in and Check-out – Required Information**

The mobile app sends the following information during check-in and check-out.

**Important:** Assets are not part of attendance check-in or check-out. Attendance does not ask which assets a person holds and does not assign, return, or block attendance based on assets. Asset management remains separate.

### **4.1 Schedule**

- Required during check-in.

- Identifies the schedule the person is working.

- Check-out uses the open attendance record created during check-in.

- A new schedule is not selected during check-out.

### **4.2 Map Point**

- Required for both check-in and check-out.

- Contains two values: longitude and latitude.

- The location must fall within the configured site radius.

- The radius is stored in kilometres.

- If the site does not have a map point or radius configured, the punch is rejected.

### **4.3 Photo**

**For Guards:**

- Required during check-in and check-out.

- Matched against the profile photo before saving the punch.

- Stored with its own latitude, longitude, and capture time.

**For Site Supervisors:**

- Optional during check-in and check-out.

- Stored if submitted.

- Not matched against the profile photo.

### **4.4 Site QR Code**

- Optional during check-in and check-out.

- If submitted, it must be a valid site QR code.

- The QR code must belong to the site assigned to the schedule.

- A QR code belonging to another site is rejected.

- If no QR code is submitted, QR validation is skipped.

### **4.5 Place Information**

Optional information includes:

- Full address.

- Country.

- State.

- City.

- Street.

- ZIP code.

When the names match a known country, state, and city, those records are also stored.

### **4.6 Device and Network Information**

- Device information is optional.

- The server stores the request's IP address.

- The server stores the punch time.

- During check-in, the system also stores:

  - Late minutes in force.

  - Early minutes in force.

  - The rule from which the applicable grace values were obtained.

### **4.7 Check-in and Check-out Time Rules**

**Check-in:**

- Rejected if earlier than the allowed early-check-in time.

- Rejected if the shift has already ended.

**Check-out:**

- Allowed after the person has checked in.

- Can happen even before the scheduled shift start time.

- If checkout is too early, it is still saved and an Early Checkout Approval request is created.

## **5. Late Check-in and Early Checkout Settings**

Two separate settings control attendance time rules:

1.  Company Attendance-Day Settings.

2.  Grace Configuration.

The Security Company can update both settings. Company Role can update them when their assigned role includes the corresponding settings permission.

### **5.1 Company Attendance-Day Settings**

These settings are maintained as one row per company on the common settings screen.

The same values apply to Guards and Site Supervisors.

**A. Early Check-in**

Defines how many minutes before the shift starts a person is allowed to check in.

- Allowed range: 5–120 minutes.

- A check-in earlier than this allowance is rejected.

- Default: 30 minutes.

**B. Auto Checkout After the Shift**

Defines how many minutes after the shift ends the system automatically checks out a person who has not manually checked out.

- Allowed range: 5–480 minutes.

- Default: 120 minutes.

**C. Approval Escalation**

Defines how long a late check-in or early checkout request can remain pending with a Site Supervisor before moving to the company.

- Allowed range: 30–10,080 minutes (7 days).

- Default: 2,880 minutes (48 hours).

### **5.2 Grace Configuration**

Grace Configuration determines whether a punch is considered on time after it has passed the early-check-in allowance.

The configuration contains two values:

1.  Late Check-in Grace.

2.  Early Checkout Grace.

Rules:

- Each value must be a whole number between 0 and 240 minutes.

- Guards and Site Supervisors have separate configurations.

- A Guard's configuration is not applied to a Site Supervisor, and vice versa.

**A. Late Check-in Grace**

Defines how many minutes after the shift starts a check-in can still be considered on time.

- A punch after the shift start plus the configured grace period is accepted but creates a Late Check-in Approval request.

- A punch at the exact grace limit is still considered on time.

- Default: 15 minutes.

**B. Early Checkout Grace**

Defines how many minutes before the shift ends a checkout can still be considered normal.

- A checkout earlier than the shift end minus the configured grace period is accepted but creates an Early Checkout Approval request.

- A checkout at the exact grace limit is considered normal.

- Default: 15 minutes.

### **5.3 Grace Configuration Priority**

The system selects the applicable grace configuration using the following priority order. Once a matching rule is found, the search stops.

1.  **Individual Person:** A rule configured directly for that Guard or Site Supervisor.

2.  **Person's Group:** A rule configured for the relevant group:

    - Employee Group for a Guard.

    - Supervisor Group for a Site Supervisor.

3.  **Site:** A rule configured for the relevant site and person type.

4.  **Company Default:** A company-wide rule for Guards or Site Supervisors.

5.  **Built-in Default:** 15 minutes for late check-in and 15 minutes for early checkout.

### **5.4 When Grace Values Are Stored**

**At Check-in:**

- The late grace value used during check-in is copied onto the attendance punch.

- Updating the grace configuration later does not change an already saved check-in punch.

**At Check-out:**

- The early checkout grace value is read again from the current configuration.

- This live value determines whether the checkout is considered early.

- The value used is also saved on the attendance punch.

## **6. How Attendance Time Rules Are Applied**

### **Example Configuration**

| **Setting**              | **Value**   |
|--------------------------|-------------|
| Shift Start              | 09:00       |
| Shift End                | 17:00       |
| Early Check-in Allowance | 30 minutes  |
| Late Check-in Grace      | 15 minutes  |
| Early Checkout Grace     | 15 minutes  |
| Auto Checkout            | 120 minutes |

### **6.1 Check-in Scenarios**

**08:29**

- Check-in is rejected.

- The person is trying to check in earlier than the allowed 30-minute window.

**08:30 to 09:15**

- Check-in is accepted.

- Attendance remains on time.

- No approval is required.

- 09:15 is exactly the 15-minute grace limit, so it is still considered on time.

**09:16 to 17:00**

- Check-in is accepted.

- A Late Check-in Approval request is created.

- The request stores:

  - Shift start time.

  - Actual punch time.

  - Allowed grace minutes.

  - Minutes beyond the grace period (at least 1 minute).

**After 17:00**

- Check-in is rejected because the shift has ended.

### **6.2 Check-out Scenarios**

**16:45 or Later**

- Normal checkout.

- 16:45 is exactly the 15-minute grace limit.

- Attendance and salary attendance figures are updated.

- No approval is required.

**16:44 or Earlier**

- Checkout is saved.

- An Early Checkout Approval request is created.

- The person is checked out regardless of the approval status.

**Still Checked In at 19:00**

- The automatic checkout job checks out the person.

- The checkout time is recorded as 19:00.

- The punch is marked as Automatic Checkout.

- This is shift end plus 120 minutes.

## **7. Auto Checkout**

### **7.1 Overview**

Auto Checkout is controlled by the Auto Checkout After the Shift setting under Company Attendance-Day Settings.

- It runs only on production or staging servers.

- It does not run on a local development server.

- A background job checks every 15 seconds for open attendance punches that have passed the configured auto-checkout time.

### **7.2 What Auto Checkout Saves**

- Checkout time is recorded as shift end plus the configured auto-checkout minutes.

- It does not use the exact time when the background job happens to execute.

- The punch is marked as Automatic.

- Place information is stored as:  
  > "Automatic checkout - Missed manual checkout"

- No actual map point or photo is stored.

### **7.3 What Auto Checkout Does Not Do**

Auto Checkout:

- Does not create an Early Checkout Approval request.

- Does not ask for a QR code.

- Does not request a photo.

- Does not request location information from the phone.

### **7.4 When a Schedule Is Deleted**

If a schedule is deleted while the person is still checked in:

- The open punch is checked out immediately.

- The checkout is marked as Automatic.

- The same placeholder place information is stored.

## **8. Attendance Approval**

### **8.1 Overview**

A late check-in or early checkout creates one Attendance Approval request.

Each request has two approval steps:

1.  Site Approval.

2.  Company Approval.

Each step can have one of the following statuses:

- Pending.

- Approved.

- Rejected.

- Escalated.

**Important Rules:**

- Company Approval is the final decision that determines whether the attendance day is accepted.

- Site Approval alone does not close the request.

- Site Management cannot approve attendance requests.

- A Guard cannot approve their own request.

- A Site Supervisor can act only on a Guard working at a site assigned to that supervisor.

- A Site Supervisor can act only while both approval steps are still pending.

### **8.2 Guard's Late Check-in or Early Checkout**

**Scenario 1: Site Has a Site Supervisor**

When a Guard's late check-in or early checkout creates an approval:

- Both Site and Company approval steps start as Pending.

- A Site Supervisor assigned to that site can approve or reject.

- The company cannot act until the site step is completed or escalated.

- The company is notified that the request is waiting at the site.

**Scenario 2: Site Has No Site Supervisor**

- The Site Approval step starts as Escalated.

- The company becomes the only reviewer.

**Scenario 3: Site Supervisor Approves**

- Site Approval changes to Approved.

- The attendance day is not rewritten.

- The company is asked to confirm the request.

- Company Approval remains Pending.

**Scenario 4: Site Supervisor Rejects**

- The supervisor must select one of the three attendance actions.

- A rejection reason is required.

- The selected action is immediately applied to the attendance day and, where applicable, the open salary.

- The company can still override the supervisor's decision.

- Company Approval remains Pending.

**Scenario 5: Request Remains Pending Too Long or the Last Supervisor Is Removed**

- The Site Approval step changes to Escalated.

- The supervisor can no longer take action.

- The company becomes the reviewer.

- Escalation time is based on the Approval Escalation setting under Company Attendance-Day Settings.

**Scenario 6: Company Approves**

- Company Approval becomes the final acceptance.

- If a supervisor rejection has already marked the day Absent, Half Day, or applied a penalty, that action is cleared.

- Any amount deducted by the earlier action is removed from the open salary.

- The day is treated as approved.

- The person is notified.

- No further action is allowed unless the company later revokes a rejection.

**Scenario 7: Company Rejects**

- Company rejection is the final decision.

- The company must select one of the three attendance actions.

- The company's action replaces the supervisor's previously selected action.

- The person is notified.

### **8.3 Site Supervisor's Own Late Check-in or Early Checkout**

When a Site Supervisor creates a late check-in or early checkout request:

- The Site Approval step is skipped.

- Site Approval starts as Approved.

- Company Approval starts as Pending.

- Another Site Supervisor cannot approve the request.

- The company is the only reviewer.

**Company Permissions:**

- Security Company can always approve, reject, and revoke.

- Company Role can approve and reject when their role includes Attendance Approval Permission.

- Revoke requires Penalty Review Permission.

## **9. Attendance Rejection – Three Available Actions**

A rejection and a manual correction of a past day use the same three attendance actions.

The reviewer must:

- Select one action.

- Enter a reason.

The action is rejected if the salary for that month has already been released.

### **9.1 Absent**

- The attendance day is marked as Absent.

- No additional money amount is deducted on top of the absent day.

### **9.2 Half Day**

- The attendance day is marked as Half Day.

- Half of that day's wage is deducted from the open salary.

### **9.3 Deduct Penalty from Salary**

- The attendance day is marked as Absent.

- The reviewer enters a deduction amount.

- The amount must be greater than zero.

- The amount cannot exceed the salary limit for that period.

**For Attendance Approval:**

- The reviewer must also select one active penalty option from the company's penalty catalog.

- The selected option is stored as the named reason for the deduction.

**For Manual Attendance Correction:**

- The reviewer enters the deduction amount and reason manually.

## **10. Only the Latest Action Applies**

### **10.1 Main Rule**

A day can have only one final action applied at a time.

When a second action is accepted for the same person on the same day:

- The first action is removed from the attendance day.

- The amount deducted by the first action is removed from the open salary.

- The day is updated with the second action only.

- The first request remains in history and is marked as Replaced.

- The replaced action no longer applies.

If a third action is accepted, the same process applies to the second action.

**Important:** Attendance and salary always follow the latest accepted action.

### **10.2 Where This Rule Applies**

The latest-action rule applies when the later action comes from:

- A company rejection.

- A later manual correction.

- A company rejection replacing an action previously applied by a Site Supervisor.

An older action marked Replaced cannot be revoked.

Only the action currently applied to the attendance day can be revoked.

### **10.3 Example**

1.  A Site Supervisor rejects a late check-in and applies a salary penalty of 100.

2.  The amount 100 is deducted from the open salary.

3.  The company later rejects the same request as Absent.

4.  The previous penalty of 100 is removed.

5.  The attendance day is marked Absent.

6.  Only the Absent action applies.

If the company instead accepts a later manual Half Day correction:

- The Absent action is removed.

- Only the Half Day action applies.

## **11. Revoking an Applied Action**

### **11.1 Who Can Revoke?**

The company can revoke an action that has already been applied to the attendance day.

**Permissions:**

- Security Company can always revoke.

- Company Role requires Penalty Review Permission.

- Site Supervisor cannot revoke.

- Site Management cannot revoke.

- Guard cannot revoke.

### **11.2 Revoke Conditions**

Revoke is allowed only when:

- The action currently owns the attendance day.

- The salary for that month has not been released.

- A reason is provided.

- The reason contains letters.

### **11.3 Revoke Options**

After entering the reason, the screen asks the company to select one of two results.

**Option 1: No Penalty**

Screen label: "Approve this attendance"

- Removes the current Absent mark, Half Day mark, or penalty amount.

- Removes the associated money from the open salary.

- Treats the attendance day as approved.

- For a manual correction, the punch times saved by that correction remain.

- The attendance day no longer displays the penalty badge.

**Option 2: Previous Penalty**

Screen label: "Keep previous action for this attendance record"

- Removes the current action, including its associated amount.

- Restores the previous action to the attendance day and open salary.

- If the previous action was a penalty, the penalty amount is applied again.

- If the previous action was Half Day or Absent, that attendance status is applied again.

- If there was no previous action, the day remains without this penalty.

### **11.4 Where Revoke Applies**

The same two options are used when:

- The company revokes an Attendance Approval rejection.

- The company revokes an applied Manual Attendance correction.

Revoke covers:

- Absent.

- Half Day.

- Salary Penalty.

**Important:** A normal edit of punch times or deletion of a punch is not revoked through these two options.

# **12. MANUAL ATTENDANCE**

## **12.1 Overview**

Manual Attendance is a separate queue used to correct a **past attendance day**.

**Common Rules**

- Manual Attendance is not allowed for today (based on the company timezone).

- Manual Attendance is not allowed for a month whose salary has already been released.

- Manual Attendance is separate from the Penalties List.

- Each correction applies to one person, one schedule, and one date.

- The selected schedule must belong to the selected person.

- The subject may be a Guard or a Site Supervisor (company membership is required).

- A day can have only one final Manual Attendance action at a time (see Latest Action Rule).

## **12.2 Guard Manual Attendance**

### **12.2.1 Role of the Guard**

- A Guard cannot submit a Manual Attendance request for themselves or anyone else.

- A Guard can only be the subject of a correction created by the Company or a Site Supervisor.

### **12.2.2 Who Can Correct a Guard’s Day**

**A. Company / Company Role**

- Security Company can create a Manual Attendance correction for a Guard.

- Company Role can create one when the role includes **Manual Entry Add** permission.

- The correction is applied immediately upon saving (no second approval required).

- Company can later revoke an applied Absent, Half Day, or Penalty action.

**B. Site Supervisor**

- Can file a correction only for a Guard working at a site assigned to that supervisor.

- The request remains in **Pending** status.

- Company is notified.

- Supervisor can cancel the request while it is Pending.

- Supervisor cannot approve or revoke the request.

**C. Company Decision on a Site Supervisor Request (Guard Subject)**

- Company can approve or reject the request.

- On approval, Company may keep or change:

  - Attendance action

  - Check-in time

  - Checkout time

  - Penalty amount

- On approval, the correction is applied and the requester is notified.

- On rejection, the request is closed and the attendance day remains unchanged.

- Company Role requires **Manual Entry Add** permission to approve or reject.

**D. Site Management**

- Can open the Manual Attendance list and view requests for its site.

- Cannot submit, approve, reject, or revoke requests.

### **12.2.3 Guard Flow (Summary)**

1.  A past Guard attendance day requires correction.

2.  Company creates the correction → Applied immediately.

3.  Site Supervisor creates the correction → Pending.

4.  If Pending, Company can approve (optionally edit) or reject the request.

5.  Site Supervisor can cancel the request while it is Pending.

6.  Once approved, the correction updates the Guard’s attendance day.

7.  Only Company can revoke an applied correction.

## **12.3 Site Supervisor Manual Attendance**

Two cases must be treated separately: Site Supervisor as Requester and Site Supervisor as Subject (Personal Day).

### **12.3.1 Site Supervisor as Requester (Filing a Correction)**

- May file Manual Attendance only for Guards at assigned sites.

- Cannot file Manual Attendance for:

  - Themselves (personal attendance day).

  - Another Site Supervisor.

- The request remains in **Pending** status until Company makes a decision.

- Company is notified.

- Supervisor can cancel the request while it is Pending.

- Supervisor cannot approve or revoke Manual Attendance requests.

### **12.3.2 Site Supervisor as Subject (Personal Attendance Day)**

- Site Supervisor cannot submit Manual Attendance for their own day.

- Another Site Supervisor cannot submit Manual Attendance for that supervisor’s day.

- Only Company / Company Role (with the required permission) can create a Manual Attendance correction for a Site Supervisor’s day.

- Company-created corrections are applied immediately.

- Only Company can later revoke an applied Absent, Half Day, or Penalty action for that day.

### **12.3.3 Company Decision on SS-Filed Requests**

The same approval process as the Guard flow applies.

Company can:

- Approve the request.

- Reject the request.

- Keep or change the attendance action, check-in time, checkout time, and penalty amount during approval.

This applies only to requests filed by a Site Supervisor for a Guard.

### **12.3.4 Site Management**

Site Management follows the same view-only rules described in the Guard section.

- Can view Manual Attendance requests for its site.

- Cannot submit, approve, reject, or revoke requests.

### **12.3.5 Site Supervisor Flows (Summary)**

**A. Site Supervisor Files a Request for a Guard**

1.  Select Guard, schedule, past date, attendance action, and reason.

2.  Request status becomes Pending.

3.  Company is notified.

4.  Company can approve or reject the request.

5.  Site Supervisor can cancel while the request is Pending.

6.  On approval, the Guard’s attendance day is updated.

**B. Site Supervisor Personal Attendance Day**

1.  Only Company can create the correction.

2.  The correction is applied immediately.

3.  Only Company can revoke the applied correction.

## **12.4 Who Can File – Quick Matrix**

| **Actor**                                | **For a Guard**                  | **For a Site Supervisor (Personal)** |
|------------------------------------------|----------------------------------|--------------------------------------|
| Guard                                    | Not Allowed                      | Not Allowed                          |
| Site Supervisor                          | Yes – Pending – Company Approval | Not Allowed                          |
| Company / Company Role (with permission) | Yes – Applied Immediately        | Yes – Applied Immediately            |
| Site Management                          | View Only                        | View Only                            |

## **12.5 Manual Attendance Form**

The Manual Attendance form must contain the following fields:

1.  Person

2.  Schedule

3.  Date

4.  One of the three attendance actions

5.  Reason

**Reason Validation**

- Required field.

- Minimum length: 2 characters.

- Maximum length: 500 characters.

## **12.6 Form Requirements by Action**

### **A. Deduct Penalty from Salary**

**Required Fields:**

- Check-in time

- Checkout time

- Penalty amount (must be greater than 0)

- Reason

**Attendance and Salary Calculation:**

- Attendance day is marked as Absent.

- Custom penalty amount is deducted from salary.

- No additional full-day wage deduction is applied through the Absent day count.

### **B. Half Day**

**Required Fields:**

- Check-in time

- Checkout time

- Reason

**Attendance and Salary Calculation:**

- Attendance day is marked as Half Day.

- Deduction is automatically calculated as half of that day's wage.

### **C. Absent**

**Required Fields:**

- Reason

**Attendance and Salary Calculation:**

- Check-in and checkout times are not required.

- Attendance day is marked as Absent.

- No additional custom penalty amount is applied.

## **12.7 Manual Attendance Statuses**

| **Status** | **Description**                                        |
|------------|--------------------------------------------------------|
| Pending    | Site Supervisor request waiting for Company decision.  |
| Applied    | Correction has been applied to the attendance day.     |
| Rejected   | Request rejected; attendance day remains unchanged.    |
| Cancelled  | Pending request cancelled by the Site Supervisor.      |
| Replaced   | A later accepted action has replaced this action.      |
| Revoked    | Previously applied action has been revoked by Company. |

## **12.8 Latest Action Rule**

- Accepting a second correction removes the previous action from the attendance day.

- The amount associated with the previous action is removed from the open salary calculation.

- Only the latest accepted correction applies to the attendance day.

- The previous action remains in the history with **Replaced** status.

## **12.9 Other Corrections (Edit / Delete Punch)**

Company (Office) may also perform the following corrections:

- Edit a punch time.

- Delete a punch.

**Important Rules:**

- These are not part of the three attendance actions (Penalty, Half Day, and Absent).

- These corrections cannot be revoked through No Penalty / Previous Penalty.

**Site Supervisor Edit / Delete Punch Requests**

Where enabled, Site Supervisor edit/delete punch requests follow the same subject rule:

- Requests are allowed for Guards only.

- Requests are never allowed for the Site Supervisor's own attendance.

- Requests are never allowed for another Site Supervisor's attendance.

## **13. What Each Panel Can See and Do**

### **13.1 Company Panel**

**Available Web Menus:**

- Attendance.

- Attendance Approval.

- Manual Entry.

- Grace Configuration.

- Attendance-Day Settings under Common Settings.

**Access:**

- Security Company always has access.

- Company Role can access each screen only when the role includes the corresponding permission.

- The lists display records belonging to that company only.

**Dashboard Information:**

- Today's On-Time count.

- Today's Late count.

- Today's Not-In count.

- Today's On-Leave count.

- Pending Attendance Approvals.

- Pending Manual Entries.

- Pending Penalties.

**Company Actions:**

- Make the final acceptance or rejection of attendance requests.

- Create manual attendance corrections that apply immediately.

- Revoke the action currently applied to the attendance day.

- Manage grace configuration and attendance-day settings based on permissions.

### **13.2 Site Management Panel**

Site Management can:

- Open attendance records for its own site.

- Open the Manual Attendance list for its own site.

- View individual manual attendance requests.

Site Management cannot:

- Check in or check out.

- Approve or reject late check-in or early checkout requests.

- Submit a manual attendance correction.

- Revoke an applied attendance action.

### **13.3 Site Supervisor**

**Mobile App:**

- Check in and check out against their own schedule.

**Web Panel:**

- View their own attendance.

- View Attendance Approval requests for Guards at their assigned sites.

- Approve or reject a Guard's request while it is still waiting at the site.

- Submit manual attendance corrections for eligible people at their assigned sites.

- Cancel their own pending manual attendance requests.

**Restrictions:**

- Their own late check-in or early checkout request goes directly to the company.

- They cannot approve their own attendance request.

- They cannot approve or reject manual attendance requests.

- They cannot revoke an applied action.

### **13.4 Guard**

**Mobile App:**

- Check in against their own schedule.

- Check out against their own schedule.

- View their own attendance.

**Restrictions:**

- Cannot approve late check-in or early checkout requests.

- Cannot submit manual attendance corrections.

- Receives notifications when an attendance request is decided.

### **13.5 Admin Panel**

- Admin does not manage attendance.

- The Admin panel does not include Attendance management.

## **14. Separate Modules and Related Attendance Rules**

The following modules can also affect an attendance day, but they are managed through their own screens and workflows:

1.  Holidays.

2.  Leave.

3.  Mid-shift Selfies.

4.  Separate Penalties List.

These modules are not part of:

- Check-in and check-out.

- Attendance Approval.

- Manual Attendance.

Each module maintains its own workflow and rules.

## **15. Key Business Rules Summary**

| **Area**                        | **Business Rule**                                                                                  |
|---------------------------------|----------------------------------------------------------------------------------------------------|
| Attendance                      | Daily record of a Guard or Site Supervisor working on an assigned schedule.                        |
| Check-in and check-out          | Performed through the mobile app against the person's own schedule.                                |
| Guard photo                     | Mandatory for check-in and check-out, with profile photo matching.                                 |
| Supervisor photo                | Optional and stored without profile photo matching.                                                |
| Location                        | Required for both check-in and check-out and must fall within the site's configured radius.        |
| Site QR                         | Optional; if provided, it must belong to the schedule's site.                                      |
| Overnight shift                 | Attendance belongs to the calendar day on which the shift started.                                 |
| Normal attendance               | Saved automatically without approval.                                                              |
| Late check-in                   | Saved immediately and creates an Attendance Approval request.                                      |
| Early checkout                  | Saved immediately and creates an Attendance Approval request.                                      |
| Auto checkout                   | Runs in production and staging, not local development.                                             |
| Attendance Approval             | Has Site Approval and Company Approval steps.                                                      |
| Final approval                  | Company Approval determines the final acceptance.                                                  |
| Site Supervisor's own request   | Skips Site Approval and goes directly to the company.                                              |
| Rejection actions               | Absent, Half Day, or Deduct Penalty from Salary.                                                   |
| Latest action                   | Only the latest accepted action applies to the day and open salary.                                |
| Revoke                          | Only the company can revoke the action currently applied to the day.                               |
| Manual Attendance               | Used for past-day corrections and is separate from the Penalties List.                             |
| Manual correction by company    | Applied immediately without a second approval.                                                     |
| Manual correction by supervisor | Remains pending until the company decides.                                                         |
| Salary release                  | Attendance actions and corrections are refused for a month whose salary has already been released. |
| Asset management                | Assets are not handled during attendance check-in or check-out.                                    |
| Admin                           | Does not manage attendance.                                                                        |

# **Scheduling Module – Requirements & Workflow**

## **1. Overview**

The Scheduling menu contains four screens:

1.  **Shifting**

2.  **Instruction**

3.  **Scheduling List**

4.  **Availability**

### **Key Concepts**

- **Shift:** Defines the working hours at one site.

- **Instruction:** A note or instruction created for a specific site.

- **Schedule:** Assigns an employee or site supervisor to a shift for a specified date range. Instructions from the same site can also be attached.

- **Scheduling List:** Displays assignments and provides options to add a schedule or change the period of an existing schedule.

- **Availability:** Shows which employees and site supervisors are available for future scheduling.

### **User Access and Permissions**

| **User Role**    | **Access**                                                                                                           |
|------------------|----------------------------------------------------------------------------------------------------------------------|
| Security Company | Can access and manage all four screens.                                                                              |
| Company Role     | Can access screens based on assigned list permissions. Add and update actions require the corresponding permissions. |
| Site Management  | Can view Shifting and Instruction records for their own site. Cannot add, edit, or delete records.                   |
| Admin            | Does not use the Scheduling menu.                                                                                    |

## **2. Shifting**

### **2.1 Overview**

A shift belongs to one site. The company creates shifts from the Shifting screen.

- The selected site must be an active Site Management account belonging to the same company.

- Every newly created shift is saved as active.

### **2.2 Add Shift – Fields and Validations**

**1. Name**

- Required.

- Standard shift names are Morning, Afternoon, or Evening.

- The same shift name can be used more than once at the same site.

- A shift created through Change Period can have a name in the format Custom, followed by its start and end times.

- When editing a Custom shift, its name remains Custom and is rewritten when the shift times change.

- Length: 2–55 characters.

- Allowed characters: letters, numbers, spaces, colon, underscore, brackets, full stop, and hyphen.

**2. Start Time and End Time**

- Both are required.

- Entered in hours and minutes.

- The end time can be earlier than the start time. This represents an overnight shift that finishes the next day.

- Start time and end time cannot be identical.

**3. Duplicate Time Validation**

- Shifts at the same site can overlap in clock time.

- A new shift is rejected only when its start time and end time are both identical to an existing shift at that site.

**4. Description**

- Optional.

### **2.3 Shifting List**

The list supports:

- Search by shift name or site name.

- Filter by site.

- Filter by active or inactive status.

### **2.4 Edit, Status and Delete Rules**

- A shift with an active schedule cannot be deactivated or deleted.

- Reactivating an inactive shift is rejected if another shift at the same site already has identical start and end times.

- The Add Shift form remains unavailable until the company has at least one active site.

- The pencil icon edits an individual shift, provided its site is still active.

- The site cannot be changed during editing.

- Morning, Afternoon, and Evening can be renamed among those three standard names.

- A Custom shift must retain the Custom name.

- Changing the start or end time is rejected if another shift at the same site already has the same start and end times.

- Updated shift times apply to schedules whose shifts have not started yet.

- If a shift has already started today, its hours for today remain unchanged.

- The status badge switches a shift between active and inactive. This requires Shifting Update Permission.

- Inactive shifts are excluded from:

  - Add Scheduling.

  - Old Shift selection in Change Period.

- Deleting a shift requires Shifting Delete Permission.

### **2.5 Site Management Access**

Site Management can view the Shifting list for its own site but cannot:

- Add shifts.

- Edit shifts.

- Deactivate or activate shifts.

- Delete shifts.

## **3. Instruction**

### **3.1 Overview**

An instruction belongs to one site and is created by the company from the Instruction screen.

- Every new instruction is saved as active.

- An instruction is not sent independently.

- It is attached later when the company creates a schedule for the same site.

### **3.2 Add Instruction – Fields and Validations**

**1. Site**

- Required.

- Must be an active site belonging to the same company.

**2. Title**

- Required.

- Length: 2–255 characters.

- The same title cannot be used more than once at the same site.

**3. Description**

- Required.

- Minimum length: 10 characters.

### **3.3 Instruction List**

- Site Management can view instructions belonging to its own site.

- The company can view instructions across all its sites and filter them by site.

- An instruction belonging to another site cannot be attached to a schedule.

- The list supports searching by title or site name.

- Each row includes a view icon that displays:

  - Site.

  - Title.

  - Description.

### **3.4 Edit and Delete Rules**

- The pencil icon allows editing the title and description if the site is still active.

- The site cannot be changed.

- The title must remain unique within that site.

- Deleting an instruction requires Instruction Delete Permission.

- Deleting an instruction removes it from the instruction list.

- Schedules that were already saved remain unchanged when an instruction is deleted.

### **3.5 Site Management Access**

Site Management can open the view icon for instructions belonging to its own site.

It cannot:

- Add instructions.

- Edit instructions.

- Delete instructions.

## **4. Scheduling List**

### **4.1 Overview**

The Scheduling List is the main screen for managing employee and site supervisor assignments.

Two buttons appear above the table:

**1. Add Scheduling**

- Creates a new schedule for one person.

**2. Change Period**

- Changes the shift for a selected period within an existing schedule.

- The selected days can also be moved to another site.

- Days outside the selected period remain on the original shift and site.

### **4.2 Tabs**

The list contains two tabs:

1.  **Employees:** Displays employee schedules.

2.  **Site Supervisors:** Displays site supervisor schedules.

The currently open tab determines the starting assignee type on both forms.

### **4.3 Button Access**

- Security Company can access both buttons.

- Company Role can access:

  - Add Scheduling when the role includes Scheduling Add Permission.

  - Change Period when the role includes Scheduling Update Permission.

- Site Management can view schedules for its own site but does not get either button.

### **4.4 Search and Filters**

The list supports searching by:

- Person name.

- Email.

- Mobile number.

- Site name.

- Shift name.

Available filters:

- Date range, based on the From Date.

- Active or Cancelled status.

- Site.

### **4.5 Action Column**

Each schedule row contains a view icon.

The view screen displays:

- Assignee type.

- Person name.

- Site.

- Shift name.

- Attached instructions.

- Shift time.

- From Date.

- To Date.

The pencil and calendar icons appear together only when all the following conditions are met:

- The schedule is still active.

- The To Date is after today.

- The assigned person is active and not deleted.

- The shift is active and not deleted.

- The site is active and not deleted.

**Icon visibility rules:**

| **Schedule Condition**                                                                     | **Available Actions**         |
|--------------------------------------------------------------------------------------------|-------------------------------|
| To Date is today or earlier                                                                | View only                     |
| Schedule is currently running or starts in the future, and all required records are active | View, Edit, and Change Period |

Both Edit and Change Period require Scheduling Update Permission.

### **4.6 Edit Schedule**

The pencil icon opens the same form as Add Scheduling, with the existing schedule details filled in.

**Rules for editing an existing schedule:**

- If the schedule has already started:

  - Assignee type cannot be changed.

  - Person cannot be changed.

  - From Date cannot be changed.

- While the schedule covers today, the site cannot be changed.

- A date that is already in the past can remain unchanged.

- Any newly selected date must be today or later.

- Saving performs the same schedule-overlap validation as Add Scheduling. The current schedule row is excluded from that overlap check.

- A cancelled schedule cannot be edited.

**If the person has already checked in today:**

- Person cannot be changed.

- Site cannot be changed.

- Shift cannot be changed.

- From Date cannot be changed.

- To Date and instructions can still be changed.

**Shift change rules:**

- When a schedule already covers today, changing its shift updates only days whose shifts have not started.

- Today's shift keeps its already-started hours.

### **4.7 Cancel Schedule**

The company can cancel a schedule that has not ended by clicking its Active status badge.

**Requirements and rules:**

- Requires Scheduling Update Permission.

- Cancellation is rejected if the person has already checked in on the same day.

- Cancelling closes the open tasks linked to that schedule.

- A cancelled schedule cannot be activated again.

- A schedule that has already ended cannot be cancelled.

- Site Management sees the status badge but cannot change it.

### **4.8 Delete Schedule**

Delete is a separate icon in the Action column.

**Visibility and permission:**

- Shown only before the schedule's From Date.

- Requires Scheduling Delete Permission.

- Once a schedule has started, the delete icon is no longer displayed.

**Delete behaviour:**

- Removes the schedule.

- Clears attendance rows for that schedule's date range.

- Cancels open tasks linked to that schedule.

- Deletion is rejected if the person has already checked in on the same day.

### **4.9 Employee and Site Supervisor Access**

Employees and site supervisors can view:

- Schedules assigned to them.

- The running schedule they check in on.

The following actions remain restricted to the company:

- Creating schedules.

- Editing schedules.

- Changing schedule periods.

- Deleting schedules.

- Cancelling schedules.

## **5. Add Scheduling**

### **5.1 Opening the Form**

The Add Scheduling form opens from the Add Scheduling button.

Before opening the form, the system checks whether the company has:

- At least one active site.

- At least one active person matching the type of the currently open tab.

The person must be:

- An employee when the Employees tab is open.

- A site supervisor when the Site Supervisors tab is open.

If either the site or the required person is missing:

- A warning displays the missing information.

- The form remains closed.

### **5.2 Form Fields and Validations**

**1. Assignee Type**

- Required.

- Options: Employee or Site Supervisor.

- Changing the assignee type clears the selected person.

**2. Person**

- Required.

- Select one active employee or one active site supervisor belonging to the same company.

- The list supports searching by name.

**3. Site**

- Required.

- Must be an active site belonging to the same company.

- When an employee is selected, the site is automatically filled from the employee's assigned site, if available.

- When a site supervisor is selected, the site is automatically filled from the first site already assigned to that supervisor.

- The company can change the site before saving.

- A site supervisor does not need to be assigned to the selected site beforehand.

- Changing the site clears the selected shift and instructions.

**4. Shift**

- Required.

- Must be an active shift already created for the selected site.

- Each option displays the shift name, start time, and end time.

- Shifts whose names begin with Custom appear after the other shifts.

- The site must be selected before the shift list loads.

- This form does not allow entering a new start and end time.

- New shift hours must be created through Shifting or through Change Period.

**5. Instructions**

- Optional.

- One or more instructions from the selected site can be attached.

- Instructions belonging to another site are rejected.

**6. From Date and To Date**

- Both are required.

- Both dates use the company's attendance timezone.

- Both must be today or later.

- From Date cannot be after To Date.

- From Date cannot be before the person's Join Date.

- If From Date is today, the shift's start time must still be in the future.

- A shift that has already started today cannot be assigned for today.

### **5.3 Schedule Conflict Validation**

The same person cannot have two active schedules when:

- Their schedule dates overlap; and

- Their shift clock times also overlap.

Additional rules:

- Overnight shifts are counted across midnight.

- Two shifts on the same day are allowed when their clock times do not overlap.

- Cancelled schedules are ignored during conflict validation.

### **5.4 What Happens After Saving**

The system saves:

- Company.

- Site.

- Shift.

- Assigned person.

- Date range.

- Attached instructions.

- User who created the assignment.

After saving:

- The assigned person is notified.

- Daily attendance rows are created for the schedule's date range.

- When the schedule starts today:

  - An employee's assigned site is moved to the selected site.

  - The employee's site chats follow that move.

  - A site supervisor is added to the selected site if not already assigned there.

  - Sites already assigned to the supervisor remain unchanged.

## **6. Change Period**

### **6.1 Opening Change Period**

Change Period can be opened in two ways.

**Option 1: Button Above the Scheduling List**

- The company selects the site, assignee type, people, and dates in the form.

- Multiple people of the same type can be selected together.

**Option 2: Calendar Icon on a Schedule Row**

- The selected schedule's person is locked.

- The assignee type remains hidden because the person is already known.

- The selected dates must fall within that schedule's From Date and To Date.

The row-level calendar button is displayed only when:

- The schedule is active.

- The person, shift, and site are not deleted.

- At least one day in the schedule can still be changed.

If today's shift has already started and the schedule ends today, the row-level calendar button is not displayed.

### **6.2 Form Fields and Validations**

**1. Site**

- Required.

- Must be an active site belonging to the same company.

- This is the site assigned to the days within the selected period.

- It can be different from the original schedule's site.

- Days before and after the selected period remain on the original site.

- Changing the site clears the shift selection.

**2. Assignee Type**

- Displayed only when Change Period is opened from the button above the list.

- Options: Employee or Site Supervisor.

- Changing the type clears the selected people.

**3. People**

- Required.

- Select one or more active employees or active site supervisors belonging to the same company.

- When opened from a schedule row, the person is locked to that row's person.

**4. From Date and To Date**

- Both are required.

- From Date must be today or later.

- From Date cannot be after To Date.

When opened from a schedule row:

- Both dates must fall inside that schedule's date range.

- The earliest allowed From Date is today.

- If today's shift on that row has already started, the earliest allowed From Date is tomorrow.

When opened from the button above the list:

- Any date range from today onward can be selected.

- The system identifies the schedules covering the selected dates after the dates are chosen.

**5. Schedule Selection**

This field is displayed only when Change Period is opened from the button above the list, and only when:

- Exactly one person is selected; and

- More than one active schedule for that person on the selected site overlaps the chosen dates.

Rules:

- The company selects which schedule to change.

- If only one schedule overlaps, it is selected automatically.

- When opened from a schedule row, that row is already the selected schedule.

**6. Shift**

Required after selecting the site.

There are two options:

**Option A: Old Shift**

- Select an active shift that already exists on the selected site.

- Start and end times come from the selected shift.

- Each option displays the shift name, start time, and end time.

- Shifts whose names begin with Custom appear after the other shifts.

**Option B: Add New**

- Select a shift name: Morning, Afternoon, or Evening.

- Enter the start time and end time.

- If the selected site already has a shift with the chosen name, its existing times are filled in and can be changed.

- When saving, an active shift on that site with the same start and end times is reused.

- If no such shift exists, a new active shift is created on that site.

- The new shift uses the selected name.

- If the selected name is not retained, the new shift is named Custom, followed by its start and end times.

**7. Start Time and End Time**

- Both are required.

- Entered in hours and minutes.

- End time can be earlier than start time, representing an overnight shift.

- Start time and end time cannot be identical.

- If the selected period includes today, the new shift's start time must still be in the future.

### **6.3 What Happens When the Period Is Changed**

The selected dates are removed from the existing schedule and saved with the new shift and selected site.

The result depends on the selected date range:

**Case 1: Entire Schedule Is Selected**

- The existing schedule row is updated.

**Case 2: Days Remain Before the Selected Period**

- Those days retain the old shift, old site, and old instructions.

- The original schedule ends on the day before the new period.

**Case 3: Days Remain After the Selected Period**

- Those days become a separate schedule.

- They retain the old shift, old site, and old instructions.

- The new schedule starts on the day after the selected period.

**Instruction Rules**

- Instructions remain attached to the changed days when the site stays the same.

- When the selected days move to another site, their instructions are cleared because instructions belong to a specific site.

- This form does not allow attaching new instructions.

**After Saving**

- The person is notified.

- Daily attendance records for the changed dates are rewritten against the new schedule.

- If the changed period starts today:

  - An employee's site is moved to the selected site.

  - A site supervisor is added to the selected site if not already assigned there.

- This save leaves a second schedule for the same person in place, including a schedule whose clock times overlap the new hours.

### **6.4 Multiple People**

When multiple people are selected:

- Each person's schedule is changed independently.

- If every person succeeds, the period change is successful.

- If some succeed and others fail, the result is a partial change.

- If every person fails, the entire change is refused.

### **6.5 Change Period – Rejection Rules**

The change is rejected in the following cases:

1.  From Date is before today.

2.  The schedule has already ended.

3.  The period starts today and that day's current shift has already started.

4.  The site is unchanged and the new start and end times are identical to the current shift.

5.  No active schedule covers the selected person for the chosen dates.

6.  More than one schedule overlaps the selected dates and no schedule has been selected.

7.  The selected person is not an active employee or site supervisor of the same company.

Additional rule:

- When Change Period is opened from the button above the list, selecting a site means the schedule being changed must belong to that selected site.

## **7. Availability**

### **7.1 Overview**

Availability is a read-only screen under Scheduling.

- It does not create or modify schedules.

- The company uses it to identify employees and site supervisors who can be assigned to upcoming schedules.

- Company Role can access it only when their role includes both Scheduling List Permission and Availability List Permission.

### **7.2 Tabs**

The Availability screen contains four tabs:

1.  Employees

2.  Site Supervisors

3.  Sites without Employee

4.  Sites without Supervisor

### **7.3 Employee and Site Supervisor Availability**

The Employee and Site Supervisor tabs follow the same rules:

- Only active people are included.

- Week-off days are not counted as working days.

- Approved full-day leave is not counted as a working day.

- The list supports searching by name.

- The Days filter provides:

  - All

  - Free

  - An exact count from 1 to 7.

Each person row displays:

- Person name.

- Site.

- Schedule From Date.

- Schedule To Date.

- Time remaining.

Navigation:

- Clicking the person's name opens their profile.

- Clicking the site name opens the site.

The same four availability groups also appear on the company dashboard.

### **7.4 Availability Categories**

**1. Schedule Ending Soon**

A person is currently assigned to a schedule and will become free within 7 days.

This category also includes a free gap of 1–7 working days between the current schedule and the next schedule.

- The displayed days represent the working days remaining.

**2. Gap**

A person is not scheduled today and has a gap of 1–7 free working days between a schedule that has ended and the next schedule.

**3. Upcoming**

A person is not scheduled today, but their next schedule starts on a future date.

- The displayed days represent the number of days until the next schedule starts.

**4. Free**

A person has no schedule today and no upcoming schedule.

### **7.5 Sites Without Employee**

- Displays active sites that do not have an employee scheduled today.

- A site with only a site supervisor scheduled today is still included.

- The list displays the site name.

- The list supports searching by site name.

### **7.6 Sites Without Supervisor**

- Displays active sites that do not have an active site supervisor assigned to them.

- This is based on the supervisor's assigned sites, not on whether the supervisor has a schedule today.

- The list displays the site name.

- The list supports searching by site name.

## **8. Key Business Rules Summary**

| **Area**                | **Business Rule**                                                                                                                    |
|-------------------------|--------------------------------------------------------------------------------------------------------------------------------------|
| Shift ownership         | Each shift belongs to one site.                                                                                                      |
| Shift overlap           | Clock-time overlap is allowed; identical start and end times at the same site are not.                                               |
| Overnight shifts        | A shift ending earlier than its start time finishes the next day.                                                                    |
| Instruction ownership   | Each instruction belongs to one site and can only be attached to schedules for that site.                                            |
| Schedule assignment     | A schedule assigns one employee or site supervisor to a site and shift for a date range.                                             |
| Schedule conflicts      | The same person cannot have active schedules with overlapping dates and overlapping clock times when created through Add Scheduling. |
| Cancelled schedules     | Cancelled schedules are ignored during schedule-conflict validation.                                                                 |
| Attendance              | Daily attendance rows are created for the schedule date range.                                                                       |
| Schedule editing        | Editing is restricted based on whether the schedule has started and whether the person has checked in today.                         |
| Change Period           | The selected period is separated from the original schedule; days outside it retain the original shift, site, and instructions.      |
| Availability            | Week-offs and approved full-day leave are excluded from working-day availability calculations.                                       |
| Site Management         | Can view its own site's Shifting, Instruction, and schedule information but cannot manage scheduling records.                        |
| Employee and Supervisor | Can view their own assigned schedules. Schedule creation and management remain with the company.                                     |

# **Penalties – Requirements & Workflow**

## **1. Overview**

A penalty is a deduction raised against an employee or a Site Supervisor. Each penalty is stored as a single case.

The Company, Company Role, Site Management, Site Supervisor, and the person against whom the penalty is raised can access the same case from their respective panels, subject to their assigned permissions.

Each penalty record stores:

- The person against whom the penalty is raised.

- The company and site associated with the case.

- The selected penalty option.

- The original penalty amount.

- The company-approved amount.

- The penalty status.

- Comments and optional images.

- The person who raised the penalty.

- The penalty date.

Closing the screen does not delete the penalty case.

### **1.1 Penalties That Are Managed Separately**

The Penalties list does not include the following cases:

- **Attendance Rejection:** Attendance rejection and manual attendance correction remain under the Attendance module. These can mark a day as Absent, Half Day, or Penalty Deduction without creating a record in the Penalties list.

- **Missed Selfie:** A missed selfie rejected as a penalty is stored as a penalty but is excluded from this list. It is managed under Missed Selfie.

- **Incomplete Task Deduction:** An incomplete task deduction is stored against the task and decided during salary release. It is not part of this Penalties list.

## **2. Who Can Raise a Penalty?**

### **2.1 Company**

- Can raise a penalty from the web Penalties screen using **Issue Penalty**.

- Can also raise a penalty from the mobile app.

- The penalty is approved immediately.

- The amount entered is stored as the company-approved amount.

- The deduction is applied to that month's pay immediately.

### **2.2 Company Role**

- Can raise a penalty from the same web and mobile screens.

- The staff member must have the **Penalty Add Permission**.

- The penalty is approved immediately.

### **2.3 Site Supervisor**

- Can raise a penalty only from the mobile app.

- Can raise a penalty only against an employee.

- The employee must be assigned to a site that the Site Supervisor is assigned to.

- The penalty remains Pending until the company approves or rejects it.

- A Site Supervisor cannot raise a penalty against another Site Supervisor.

### **2.4 Users Who Cannot Raise a Penalty**

- Site Management cannot raise a penalty from the Penalties screen.

- Admin cannot raise a penalty.

- Sub Admin cannot raise a penalty.

- Employees cannot raise a penalty.

## **3. Who Can a Penalty Be Raised Against?**

### **3.1 Employee**

- The web form uses the **Employees** tab.

- The employee must already be assigned to a site.

- The selected site is stored in the penalty record.

- A Site Supervisor can raise a penalty only against an employee assigned to one of their sites.

- The company selects the site first and then selects the employee.

### **3.2 Site Supervisor**

- The web form uses the **Site Supervisors** tab.

- Only the Company or Company Role with the Penalty Add Permission can raise a penalty against a Site Supervisor.

- The Site Supervisor must be assigned to at least one site.

- The company selects the site.

- If no site is selected, the first assigned site is stored.

- A Site Supervisor cannot raise a penalty against another Site Supervisor.

### **3.3 Common Validation Rules**

The following rules apply when raising a penalty:

- The person must have a net wage on the penalty date.

- The penalty amount must be greater than zero.

- The penalty amount cannot exceed the person's monthly net wage applicable on the penalty date.

- If the salary for that month has already been released, the company cannot add an approved penalty for that month.

## **4. What Information Is Saved on a Penalty?**

Each penalty record stores the following information:

### **4.1 Person**

- Person's name.

- Person type: Employee or Site Supervisor.

### **4.2 Company and Site**

- The company that owns the penalty case.

- The Site Management account associated with the site.

### **4.3 Penalty Option**

- One active penalty option selected from the company's penalty catalog.

### **4.4 Penalty Amount**

- The amount entered when the penalty is raised.

- The amount is stored in Kuwaiti dinar (KWD).

- If the selected penalty option has a preset amount, the amount is filled automatically.

- The person raising the penalty can change the preset amount before saving.

- The amount must be greater than zero.

### **4.5 Company-Approved Amount**

- Remains empty while the case is Pending or Rejected.

- The list displays a dash (-) when the approved amount is empty.

- It is filled when the company approves the penalty.

- When the Company raises the penalty, the company-approved amount is the same as the original penalty amount.

### **4.6 Status**

The penalty can have one of the following statuses:

- Pending

- Approved

- Rejected

- Revoked

### **4.7 Penalty Date and Created Date**

- The penalty date is stored using the company's attendance timezone.

- The penalty date can be today or any date going back to the first day of the previous month.

- A future penalty date is not allowed.

- The time when the penalty case was created is stored separately and displayed as **Created Date**.

### **4.8 Comments**

**Mobile App:**

- A comment is mandatory.

- Minimum length: 5 characters.

**Web:**

- A comment is mandatory only when the selected penalty option is **Others**.

- Minimum length: 5 characters when required.

### **4.9 Images**

- Images are optional.

- Maximum number of images: 5.

- Supported formats: PNG, JPG, and WEBP.

- Maximum file size: 5 MB per image.

### **4.10 Place**

**Mobile App:**

- The device location is stored when the penalty is raised.

- This does not apply when the Company raises the penalty.

**Web:**

- The Issue Penalty form does not ask for a place.

## **5. Penalty Options**

### **5.1 Penalty Options Management**

The Company manages the penalty option catalog from:

**Web Menu → Penalties → Penalty Options**

Company Role can access the catalog only when their role includes the required permissions.

| **Action**                       | **Required Permission**          |
|----------------------------------|----------------------------------|
| View penalty options             | Penalty Option List Permission   |
| Add a penalty option             | Penalty Option Add Permission    |
| Edit a penalty option            | Penalty Option Update Permission |
| Activate or deactivate an option | Penalty Option Update Permission |

The following users cannot manage the penalty option catalog:

- Site Management

- Site Supervisor

- Employee

They can only select an active penalty option when raising a penalty.

### **5.2 Penalty Option Fields and Validation**

Each penalty option contains:

- Title in English.

- Title in Hindi.

- Title in Arabic.

- Title in Urdu.

- Optional preset amount in Kuwaiti dinar (KWD).

Validation rules:

- The English title must be unique.

- The title must contain between 2 and 150 characters.

- The preset amount, when provided, must be greater than zero.

- The maximum preset amount is KWD 99,999.99.

- Inactive options must not appear when raising a penalty.

- Deactivating an option must not change penalties already raised using that option.

### **5.3 Special Option: Others**

- **Others** is created automatically with the penalty catalog.

- It has no preset amount.

- The person raising the penalty must enter the amount.

- A comment is mandatory when this option is selected.

- Others cannot be edited.

- Others can still be deactivated.

### **5.4 Default Penalty Options**

The first time the Company opens Penalty Options, the system creates the standard penalty options if they do not already exist.

- All standard options are active by default.

- Each standard option has a preset amount, except Others.

- The Company can add additional options.

- The Company can change the title or amount of existing editable options.

### **5.5 Standard Penalty Option Catalog**

| **Penalty Amount**   | **Penalty Reasons**                                                                                                                                                                                                                                                                                                                                                                        |
|----------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **KWD 5**            | The company's uniform is not clean. Not wearing work ID.                                                                                                                                                                                                                                                                                                                                   |
| **KWD 10**           | Security guard late for work. Lack of personal hygiene. Eating in an area not designated for that purpose on the site. Failure to carry out the supervisor's work orders. Using the phone during working hours. Smoking while working in undesignated areas. Lack of cleanliness in the accommodation for each individual. Disturbing colleagues inside company vehicles during transport. |
| **KWD 15**           | Absence without prior permission. Not wearing the company uniform. Sleeping during working hours. Leaving the workplace.                                                                                                                                                                                                                                                                   |
| **KWD 20**           | Misuse of wireless communication devices. Smoking inside company vehicles. Eating in company vehicles. Disturbing roommates. Interfering in matters outside the job description. Violating public rules, morals, customs, and traditions.                                                                                                                                                  |
| **KWD 25**           | Failure to comply with security and safety procedures. Failure to report the receipt of deposits on the site at the same time.                                                                                                                                                                                                                                                             |
| **KWD 30**           | Speaking inappropriately to the supervisor or site administration. Failure to follow the instructions of the housing supervisor. Failure to adhere to the etiquette of dialogue with site visitors.                                                                                                                                                                                        |
| **KWD 50**           | Gathering or assembling during working hours. A fight between individuals during working hours at the site. Failure to notify the company of an incident at the site. A fight among the security personnel at the residence. Damage to any part of the company's vehicles. Damaging any part of the company housing.                                                                       |
| **KWD 100**          | Tampering with attendance and departure records. Contacting the site administration and transferring information from the company. Requesting any personal requests from the site administration.                                                                                                                                                                                          |
| **KWD 250**          | Proving theft cases against the security guard.                                                                                                                                                                                                                                                                                                                                            |
| **No preset amount** | Others. The amount is entered manually when the penalty is raised.                                                                                                                                                                                                                                                                                                                         |

## **6. Company Actions: Approve, Reject, and Revoke**

Only the following users can approve, reject, or revoke a penalty:

- Company.

- Company Role whose role includes the **Penalty Review Permission**.

Site Management and Site Supervisors cannot approve, reject, or revoke penalties.

### **6.1 Available Actions Based on Status**

| **Current Status** | **Available Action** |
|--------------------|----------------------|
| Pending            | Approve, Reject      |
| Approved           | Revoke               |
| Rejected           | No further action    |
| Revoked            | No further action    |

A rejected or revoked penalty can still be opened and viewed, but it cannot be changed.

### **6.2 Approve a Penalty**

Approval is allowed only for a Pending case.

The company:

1.  Opens the pending penalty case.

2.  Reviews the employee or Site Supervisor details.

3.  Reviews the original penalty amount and any comments.

4.  Enters the company-approved amount.

Approval rules:

- The company-approved amount initially defaults to the original penalty amount.

- The Company can change this amount before approval.

- The amount must be greater than zero.

- The amount cannot exceed the person's monthly net wage on the penalty date.

- The penalty cannot be approved if the salary for that month has already been released.

- After approval, the status becomes **Approved**.

- The company-approved amount is used for payroll deduction.

- The original penalty amount remains stored in the case.

### **6.3 Reject a Penalty**

Rejection is allowed only for a Pending case.

- A rejection reason is mandatory.

- The status changes to **Rejected**.

- No salary deduction is applied.

- The company-approved amount remains empty.

### **6.4 Revoke a Penalty**

Revocation is allowed only for an Approved case.

Conditions:

- Salary for the penalty month must not have been released.

- A revoke reason is mandatory.

- The reason must contain at least one letter.

After revocation:

- The status changes to **Revoked**.

- The company-approved amount is removed from that month's penalty deductions.

- The penalty case remains in the list.

### **6.5 Decision History**

Once a case has been approved, rejected, or revoked, it cannot be approved or rejected again.

The detail screen of a decided case displays:

- Who made the decision.

- When the decision was made.

- Rejection reason, if rejected.

- Revocation reason, if revoked.

## **7. How an Approved Penalty Affects Salary**

### **7.1 Salary Month**

The salary month is determined by the **penalty date**, using the company's attendance timezone.

It is not necessarily the month in which the penalty case was created.

### **7.2 Deduction Amount**

- The company-approved amount is used for the salary deduction.

- The deduction is added to the person's penalty deductions for that month.

- If the salary row for that month does not exist, the system creates one and marks it as **Not Released**.

### **7.3 Maximum Allowed Penalty Amount**

The maximum allowed amount is the net wage applicable to the person on the penalty date.

The applicable wage is determined as follows:

- If the current wage has already started by the penalty date, the current wage is used as the maximum.

- If the current wage starts after the penalty date, the earlier wage history is used as the maximum.

The Issue Penalty form and Approve form must display this maximum amount before the penalty is saved.

A person who does not have a wage on the penalty date cannot have a penalty saved.

### **7.4 Salary Deduction Rules by Status**

| **Penalty Status** | **Salary Impact**                                                            |
|--------------------|------------------------------------------------------------------------------|
| Pending            | No deduction                                                                 |
| Rejected           | No deduction                                                                 |
| Approved           | Company-approved amount is deducted                                          |
| Revoked            | Previously added deduction is removed, provided salary has not been released |

### **7.5 After Salary Release**

Once salary for a month has been released:

- Existing approved penalties for that month remain unchanged.

- The Company cannot approve a new penalty for that month.

- The Company cannot revoke an already approved penalty for that month.

## **8. Notifications**

### **8.1 When a Site Supervisor Raises a Penalty**

When a Site Supervisor raises a penalty:

- The Security Company receives a notification.

- Every Company Role user whose role includes the **Penalty List Permission** receives a notification.

- The employee against whom the penalty is raised does not receive a notification at this stage.

- The Site Supervisor does not receive a notification about their own case.

### **8.2 When the Company or Company Role Raises a Penalty**

- The penalty is approved immediately.

- No penalty notification is sent.

### **8.3 After a Company Decision**

Approving, rejecting, or revoking a penalty does not send another penalty notification.

The case simply changes its status in the list.

## **9. Common List, Search, Filters, and Export**

### **9.1 List Sorting**

- Penalty records are displayed with the newest records first.

### **9.2 Search**

Search must match:

- Person's name.

- Site name.

- Comments.

For an employee viewing their own penalty list, search matches the comments.

### **9.3 Filters**

The list supports:

- Start date.

- End date.

- Status: All, Pending, Approved, Rejected, or Revoked.

A record is included in the selected date range when either:

- The penalty date falls within the range, or

- The created time falls within the range.

### **9.4 Export**

- Anyone who has access to the penalty list can export the list.

- Export formats: Excel and PDF.

- Export uses the same filters applied to the list.

- Export is displayed only when the list contains rows.

The exported file includes:

- Company name.

- Selected date range.

- Person.

- Site.

- Created By.

- Comments.

- Penalty Amount.

- Company Approved Amount.

- Status.

- Penalty Date.

- Created Date.

## **10. Company Dashboard and Sidebar Count**

The Company dashboard displays a card for **Pending Penalty Requests**.

- Clicking the card opens the Employees tab filtered to Pending.

- The sidebar count displays the same pending employee penalty cases.

- The Site Supervisors tab does not contribute to this count because penalties against Site Supervisors are approved immediately when raised by the Company.

- Site Management does not display a pending penalty sidebar count.

## **11. Panel-Wise Access and Permissions**

### **11.1 Company Panel**

**Web Menu → Penalties**

The Company panel includes:

- Penalties

- Penalty Options

Access rules:

- The Security Company always has access.

- Company Role access depends on assigned permissions.

**Web Penalties Screen**

The list is divided into two tabs:

1.  Employees

2.  Site Supervisors

The Employees tab displays the pending count.

Available filters:

- Search.

- Date range.

- Site Management.

- Site Supervisor on the Employees tab.

- Status.

The Site Supervisor filter limits the list to sites assigned to that supervisor.

The **Issue Penalty** action is available on this screen.

List columns:

- Person.

- Site.

- Penalty Amount.

- Company Approved Amount.

- Status.

- Created By.

- Penalty Date.

- Created Date.

- Actions.

**Company Mobile App**

The Company can access one penalty list and can:

- Raise a penalty.

- Approve a penalty.

- Reject a penalty.

- Revoke a penalty.

- Export the list.

The penalty detail screen displays:

- Person.

- Site.

- Created By.

- Penalty option.

- Comments.

- Images.

- Original penalty amount.

- Company-approved amount.

- Decision maker, decision date, and reason after a decision.

### **11.2 Company Role**

Company Role can access the same screens based on their assigned permissions.

| **Action**                                     | **Required Permission**          |
|------------------------------------------------|----------------------------------|
| View the penalty list                          | Penalty List Permission          |
| Open a penalty case                            | Penalty View Permission          |
| Issue a penalty                                | Penalty Add Permission           |
| Approve, reject, or revoke                     | Penalty Review Permission        |
| View Penalty Options                           | Penalty Option List Permission   |
| Add a penalty option                           | Penalty Option Add Permission    |
| Edit, activate, or deactivate a penalty option | Penalty Option Update Permission |

### **11.3 Site Management Panel**

**Web Menu → Penalties**

Access and functionality:

- The list displays penalties for that Site Management account's site only.

- The Site column is not displayed.

- Site filters are not displayed.

- Site Management can open penalty details.

- Site Management can export the list.

- Site Management cannot raise a penalty from this screen.

- Site Management cannot approve, reject, or revoke a penalty.

- The sidebar does not display a pending penalty count.

- The Penalty Options menu is not available.

### **11.4 Site Supervisor**

**Mobile App**

The small web menu does not include Penalties.

The mobile app contains two tabs:

1.  Employees

2.  Site Supervisors

Access and functionality:

- The Raise action is available only on the Employees tab.

- The list displays penalty cases for sites assigned to the Site Supervisor.

- The Site Supervisor can search and filter records.

- The Site Supervisor can open penalty details.

- The Site Supervisor can export the list.

- The Site Supervisor cannot approve, reject, or revoke penalties.

### **11.5 Guard**

**Mobile App**

The Guard can access only their own penalty cases.

The Guard can:

- Search their penalty records.

- Filter their penalty records.

- Open penalty details.

- Export their penalty records.

The Guard cannot:

- Raise a penalty.

- Approve, reject, or revoke a penalty.

### **11.6 Admin and Sub Admin**

- Admin does not have the Penalties menu.

- Sub Admin does not have the Penalties menu.

- Neither Admin nor Sub Admin can raise, approve, reject, or revoke penalties.

## **12. Summary of Key Business Rules**

| **Area**                     | **Key Rule**                                                                                                      |
|------------------------------|-------------------------------------------------------------------------------------------------------------------|
| Penalty creation             | Company and authorized Company Role penalties are approved immediately. Site Supervisor penalties remain Pending. |
| Site Supervisor restrictions | A Site Supervisor can raise a penalty only against an employee assigned to one of their sites.                    |
| Site Management              | Cannot raise or review penalties from the Penalties screen.                                                       |
| Penalty amount               | Must be greater than zero and cannot exceed the applicable monthly net wage.                                      |
| Penalty date                 | Today or any date back to the first day of the previous month. Future dates are not allowed.                      |
| Comments                     | Mobile requires a comment of at least 5 characters. Web requires it only for Others.                              |
| Images                       | Optional; maximum 5 images, PNG/JPG/WEBP, 5 MB each.                                                              |
| Penalty options              | Only active options can be selected when raising a penalty.                                                       |
| Approval                     | Only the Company or authorized Company Role can approve a Pending case.                                           |
| Rejection                    | Requires a reason and does not create a salary deduction.                                                         |
| Revocation                   | Only an Approved case can be revoked, before salary release, with a valid reason.                                 |
| Salary deduction             | Uses the company-approved amount and the month determined by the penalty date.                                    |
| Salary release               | After release, approved penalties cannot be revoked and new penalties cannot be approved for that month.          |
| Notifications                | A Site Supervisor-raised penalty notifies the Security Company and staff with Penalty List Permission.            |
| Export                       | Users with penalty list access can export Excel or PDF using the applied filters.                                 |
| Separate modules             | Attendance penalties, missed selfie penalties, and incomplete task deductions are managed separately.             |
| Record retention             | Closing the screen does not delete the penalty case.                                                              |

# **TASK MANAGEMENT – REQUIREMENTS & WORKFLOW**

## **1. Overview**

A Task is a piece of work assigned to one Guard or one Site Supervisor.

Each task assignment stores:

- Title.

- Description.

- Priority.

- Date range.

- Schedule.

- Assigned employee.

- Supporting files, if any.

Each working day within the task's date range is created as a separate day record.

**How the Task Works:**

1.  An authorized user creates and assigns a task.

2.  Each eligible working day within the task period gets its own day record.

3.  Company, Site Management, and Site Supervisor users manage the assignment through their panel.

4.  The assigned person updates their daily task.

5.  A Site Supervisor who receives a task follows the same daily update process as a Guard.

6.  The person who created the task is responsible for accepting completed days.

7.  Overdue open days can be moved to another date by authorized users.

8.  An incomplete day can result in a salary deduction or waiver during payroll.

**Important:**

- Each task day has its own status and history.

- A completed day is accepted only by the person who created the task.

- An incomplete-day payroll decision is stored against the task day.

- Task-related deductions are separate from the existing Penalty list.

- Closing a screen does not delete the task. The task and its daily records remain available in the list.

## **2. Who Can Create a Task?**

The following users can create tasks:

- Security Company.

- Company Role with the required permissions.

- Site Management.

- Site Supervisor.

The following users cannot create tasks:

- Admin.

- Sub Admin.

- Guard.

**Important:** Site Management and Site Supervisors cannot assign a task to themselves.

### **2.1 Company**

- Security Company can always create a task.

- Company Role can create a task when their role includes both:

  - Task List permission.

  - Add Task permission.

**Assignee Eligibility:**

The task can be assigned to:

- An active Guard.

- An active Site Supervisor.

The assigned person must belong to the same company and have an active schedule that covers the task dates.

### **2.2 Site Management**

Site Management can create a task for:

- A Guard assigned to that site.

- A Site Supervisor assigned to that site.

The selected schedule must belong to the same site.

### **2.3 Site Supervisor**

A Site Supervisor can create a task for a Guard whose schedule belongs to a site assigned to that supervisor.

### **2.4 Task Ownership and Permissions**

Only the person who created the task can:

- Edit the task.

- Change the task status

- Delete the task.

## **3. Task Information and Configuration**

### **3.1 Assignee**

Each task can be assigned to only one person:

- One Guard.

- One Site Supervisor.

The site associated with the selected schedule is stored with the task.

### **3.2 Title and Description**

**Title:**

- Minimum: 5 characters.

- Maximum: 100 characters.

**Description:**

- Minimum: 10 characters.

- Maximum: 1000 characters.

**Attachments:**

- Files can be attached to the task.

- These files serve as instructions for the entire task.

### **3.3 Task Type**

Three task types are available:

1.  Daily.

2.  Weekly.

3.  One-Time.

**A. Daily Task**

- Runs every day within the selected date range.

- An end date is required.

- The end date must be after the start date.

- A schedule must be selected.

**B. Weekly Task**

- Runs only on the selected weekdays.

- At least one weekday must be selected.

- Available days: Sunday through Saturday.

- An end date is required.

- The end date must be after the start date.

- A schedule must be selected.

**C. One-Time Task**

- Applies to one calendar day only.

- The end date must be the same as the start date.

- If a schedule is not selected, the system uses the schedule that fully covers that day.

### **3.4 Priority**

The available priority levels are:

- Low.

- Medium.

- High.

- Urgent.

If no priority is selected, the system stores **Medium** by default.

### **3.5 Date and Schedule Validation**

All task dates are calculated using the company's attendance timezone.

**Validation Rules:**

- The task start date cannot be in the past.

- The selected dates must fall within one active schedule.

- A task cannot cross two different schedules.

- The start date cannot fall on:

  - Full-day leave.

  - Company holiday.

  - Week-off.

- The end date cannot fall on:

  - Full-day leave.

  - Company holiday.

  - Week-off.

**Creating a Task for Today**

A task that includes today can still be created while today's shift is running.

It can also be created during the company's auto-checkout grace period after the shift ends.

After this window, today cannot be selected as the task start date.

### **3.6 Active and Inactive Tasks**

- Every newly created task is Active by default.

- The task creator can turn the task Off.

- Turning a task Off cancels all day records that are:

  - Pending.

  - In Progress.

  - Rescheduled.

- An inactive task cannot be turned on again.

- An inactive task cannot be edited.

## **4. Editing and Deleting Tasks**

### **4.1 Fields Allowed During Edit**

The following fields cannot be changed:

- Task Type.

- Assignee.

- Schedule.

The following fields can be changed:

- Title.

- Description.

- Priority.

- Attached files.

- End Date.

- Selected weekdays, for Weekly tasks.

### **4.2 Date Validation During Edit**

The updated dates must remain within the original schedule.

**Start Date:**

The start date can be changed only when:

- No day has been worked.

- No day record has been created.

**One-Time Task:**

A One-Time task cannot be edited once its day becomes:

- In Progress.

- Completed.

- Rescheduled.

**Changing the End Date:**

If the end date is moved earlier, day records that fall after the new end date are removed.

### **4.3 Delete Entire Task**

The entire task can be deleted only by its creator.

Deletion is allowed only when none of its day records are:

- In Progress.

- Completed.

- Rescheduled.

After deletion:

- The task is hidden.

- Its remaining day records are also hidden.

### **4.4 Delete a Single Day**

A single day can be removed only when its status is Pending.

A day cannot be individually removed when it is:

- In Progress.

- Completed.

- Rescheduled.

- Stored as Leave.

- Stored as Holiday.

- Stored as Week-Off.

Company Role must have the **Scheduled-Day Delete** permission to remove an eligible day.

## **5. How Daily Task Records Are Created**

### **5.1 Background Job**

A background job runs every 30 minutes.

For each active company, it runs once per local calendar day using that company's attendance timezone.

The job checks all active tasks and creates a separate day record when:

- The task date range includes today.

- The linked schedule is still active.

- The schedule covers today.

**Task-Type Rules:**

- Daily task: Creates a day record for every eligible day.

- Weekly task: Creates a day record only on selected weekdays.

- One-Time task: Creates one day record for its selected day.

### **5.2 Task Created During the Day**

If a task is created during the day and today qualifies:

- Today's day record is created immediately.

- The system does not wait for the next background job.

### **5.3 Duplicate Prevention**

- A day record that already exists for a particular date is not created again.

- Editing a task does not create another record for a day that was already completed or canceled.

### **5.4 Initial Day Status**

Every newly created day starts with the status **Pending**.

### **5.5 When the Day Becomes Visible to the Assignee**

A Pending day remains hidden from the assignee until the person checks in on that calendar day.

When the first check-in of the day is saved:

- All open task days covering that day become visible.

- This includes a check-in that is still waiting for approval.

Additional rules:

- Checkout does not hide the task day again.

- If the assignee is already checked in when the day record is created, the day becomes visible immediately.

### **5.6 Daily Task History**

Each task day maintains its own history.

Every status change stores:

- Date and time of the change.

- Optional note.

- Attached files, if any.

If a day is moved to another date:

- A new attempt starts.

- The earlier history is retained.

## **6. Days That Are Not Worked**

### **6.1 Skipped Day Reasons**

For a Guard, a day record is still stored when the calendar day is not a working day.

The system checks the following reasons in order:

1.  Full-day Leave.

2.  Company Holiday.

3.  Week-Off.

The day is stored as a company record.

**Rules:**

- The day is hidden from the Guard.

- The day is not considered expected work.

- The day is not considered incomplete.

### **6.2 Half-Day Leave**

A first-half or second-half leave does not skip the task day.

Instead:

- The day remains workable.

- The half-day leave information is recorded on the day row.

### **6.3 Changes to Leave, Holiday, or Week-Off**

If leave, a holiday, or a week-off changes, only a day that is still pending is updated.

The following day statuses are not changed:

- In Progress.

- Completed.

- Rescheduled.

- Canceled.

**Past Skipped Days:**

A past skipped day remains skipped even if the employee later becomes available.

**Today or Future Skipped Days:**

If a skipped day is today or in the future and the employee becomes available:

- The skipped status is cleared.

- If the employee has already checked in, they are notified about the task day.

### **6.4 Moving or Canceling a Skipped Day**

A skipped day can be moved to another date or canceled from the company side.

**Move Validation:**

- A reason is required.

- Reason length: 10–250 characters.

- The new date must be today or later.

- The new date must remain within the schedule.

If the new date falls on:

- Leave.

- Company Holiday.

- Week-Off.

The day is stored as skipped again, and the Guard is not notified.

## **7. How the Assignee Updates a Task Day**

### **7.1 Who Can Update?**

The assignee updates their own task day.

**Guard:**

- Updates the task through the mobile application.

- Can update only while checked in.

- The attendance check-in must still be open.

- Automatic checkout does not count as an open check-in.

**Site Supervisor:**

- Updates a task assigned to them through the mobile application.

- Follows the same daily update process as a Guard.

- The task day remains hidden until the supervisor checks in on that day.

- After check-in, the task day remains visible, including after checkout.

A skipped day cannot be updated.

### **7.2 In Progress**

When the assignee starts the task:

- The day status becomes In Progress.

- Photos can be added.

- Existing photos can be removed while the day remains In Progress.

- A note is optional.

- If entered, the note must contain 2–255 characters.

### **7.3 Completed**

To complete a task day:

- A note is mandatory.

- Note length must be 2–255 characters.

- At least one file must be attached.

- Completion is allowed only before the deadline.

After completion:

- The day status becomes Completed.

- The person who created the task is notified.

Starting a task does not send a notification.

### **7.5 Status Transition Restrictions**

- A day cannot be changed back to Pending.

- A Completed day cannot be changed back to In Progress.

- A Canceled day cannot be updated again.

### **7.6 Task Day Deadline**

**Guard Deadline:**

The deadline is:

Shift end time + Company's Auto-Checkout Grace.

If the shift cannot be identified, the deadline is the end of that company day.

**Site Supervisor Deadline:**

The deadline is the end of that company day.

## **8. Approve, Reschedule, and Cancel**

There is no Reject button for a Completed task day.

The task creator can:

- Accept the completed day.

- Move the completed day to another date.

Accepting a completed day changes its status to Approved and notifies the assignee.

**Important:**

- A day that is not Completed cannot be approved.

- An already Approved day cannot be approved again.

### **8.1 Accept a Completed Day**

Only the person who created the task can accept its completed day.

The following users cannot accept a completed day they did not create:

- Other Company Role.

- Site Management.

- Another Site Supervisor.

### **8.2 Move a Completed Day Waiting for Approval**

Only the task creator can move a completed day that:

- Is still Completed.

- Has not yet been approved.

The following are required:

- New date.

- Reason.

### **8.3 Move an Overdue Open Day**

An overdue open day is a day that is still:

- Pending.

- In Progress.

- Rescheduled.

The day must also be past its deadline.

**For a Guard's Task Day:**

The following users can move it:

- Security Company.

- Company Role.

- Site Management.

- Site Supervisor.

**For a Site Supervisor's Task Day:**

The following users can move it:

- Security Company.

- Company Role.

- Site Management.

This action is separate from accepting a completed day.

### **8.4 Move or Cancel a Skipped Day**

**Move:**

The following users can move a skipped day:

- Security Company.

- Company Role.

- Site Management.

- Site Supervisor.

**Cancel:**

- Security Company can cancel.

- Site Supervisor can cancel.

- Site Management can cancel only when it is the task creator.

- Company Role can cancel only when they are the task creator.

### **8.5 Move History and Notifications**

When a day is moved:

- The earlier date is retained in history.

- If the earlier day was skipped, its original skip reason is retained.

The assignee is notified only when:

- The new date is a working day.

- The assignee has already checked in on that new date.

## **8. Incomplete days and pay**

An incomplete day is still pending, in progress, or rescheduled after its deadline. A rescheduled day can also be decided before the new deadline. A skipped day, a completed day, and a canceled day are not incomplete. The decision applies to a guard and to a site supervisor. It is stored on the day. It does not create a row in the Penalty module.

The company decides during payroll, before that month’s salary is released. Company staff need the payroll release permission to apply or waive, and the penalty review permission to revoke. Each day can be decided once.

- **Add task.** On an incomplete day, the company, company staff, and Site Management can create a new task for the same assignee. Company staff also need the task list and the add permission. The new task does not change this day. The person who created the original task is not required. A Site Supervisor, a guard, and a Sub Admin cannot use this button.

- **Add penalty.** On that same incomplete day, the company, company staff, and Site Management can apply a task penalty. Company staff need the penalty add permission. This is the Apply decision: the amount is stored on the day and counted in salary. It does not create a row in the Penalty list. A completed day cannot receive it. A Site Supervisor cannot use this button. Issue Penalty on the Penalties page is a different action. That one creates a normal penalty and is not tied to a task day.

- **Apply.** An amount is stored on the day and added to that month’s salary deductions. The amount cannot be higher than that person’s salary limit for the period. A comment can be stored with it.

- **Waive.** The day is closed with no deduction. A waived day is not charged again.

- **Revoke.** Company only, and only an applied decision, and only before salary for that month is released. The amount is taken back off the draft salary. A reason can be stored. A waived decision is not revoked.

Accepting a completed day is not this decision. This decision is what salary uses for work that was not finished.

## **9. Task Reminders**

### **9.1 Reminder Background Job**

A background job checks task days every 30 minutes.

The reminder is sent only to the assignee.

**Eligibility Rules:**

- The task day must already be visible to the assignee.

- Reminders start only after check-in.

- Skipped days are not reminded.

- Pending and In Progress days are reminded while they are within their reminder window.

Additional rules:

- A Guard's task day remains eligible for one day after its end, so overnight shifts are also covered.

- A Rescheduled day continues to receive reminders until it is Completed, Canceled, or Removed, even after the original end time.

### **9.2 Guard Reminder Window**

A Guard receives reminders only while the task day's shift is running:

- From shift start.

- Until shift end.

### **9.3 Site Supervisor Reminder Window**

A Site Supervisor is not restricted to a shift window.

### **9.4 Reminder Interval Setting**

The reminder interval is configurable at the company level.

- Minimum: 30 minutes.

- Maximum: 24 hours.

If the configured minutes are empty or zero, no reminder is sent.

### **9.5 Default Reminder Intervals**

**Guard:**

| **Task Type** | **Default Reminder Interval** |
|---------------|-------------------------------|
| One-Time      | 60 minutes                    |
| Daily         | 60 minutes                    |
| Weekly        | 24 hours                      |

**Site Supervisor:**

| **Task Type** | **Default Reminder Interval** |
|---------------|-------------------------------|
| One-Time      | 6 hours                       |
| Daily         | 6 hours                       |
| Weekly        | 6 hours                       |

## **10. Incomplete Task Days and Payroll**

### **10.1 What Is an Incomplete Day?**

A task day is considered Incomplete when its status is:

- Pending.

- In Progress.

- Rescheduled.

The day must also be past its deadline.

A Rescheduled day can also receive a decision before its new deadline.

The following are not considered incomplete:

- Skipped day.

- Completed day.

- Canceled day.

This decision applies to both:

- Guard task days.

- Site Supervisor task days.

### **10.2 Payroll Decision**

The company makes the incomplete-day decision during payroll and before the salary for that month is released.

Company Role require:

- **Payroll Release permission** to Apply or Waive.

- **Penalty Review permission** to Revoke.

Each task day can receive a payroll decision only once.

### **10.3 Apply**

When the company selects Apply:

- An amount is stored on the task day.

- The amount is added to that month's salary deductions.

- The amount cannot exceed the employee's salary limit for that period.

- An optional comment can be stored.

### **10.4 Waive**

When the company selects Waive:

- The task day is closed with no deduction.

- No salary amount is deducted.

- A waived day cannot be charged again.

### **10.5 Revoke**

Revoke is allowed only when:

- The decision was Applied.

- The action is performed by the company.

- Salary for that month has not been released.

When revoked:

- The applied amount is removed from the draft salary.

- An optional reason can be stored.

A Waived decision cannot be revoked.

### **10.6 Difference Between Task Approval and Payroll Decision**

Accepting a completed task day is not the same as making an incomplete-day payroll decision.

- **Task Approval:** Confirms that the assigned work was completed and accepted.

- **Payroll Decision:** Determines whether an incomplete task day results in a deduction or is waived.

**Important:** Task-related deductions are stored on the task day. They do not create a record in the existing Penalty module or Penalty list.

## **11. Notifications**

### **11.1 When a Task Day Becomes Visible**

The assignee receives one in-app notification for each day of each task.

The notification is sent from the person who created the task.

It is triggered:

- On the first check-in of that day.

- Immediately when a day is created and the assignee is already checked in.

Rules:

- A skipped day does not generate this notification.

- The same day of the same task is not announced twice.

### **11.2 Reminder Notification**

- Sent only to the assignee.

- Follows the company reminder interval configured in Section 9.

### **11.3 Task Completed Notification**

When the assignee completes a day:

- The task creator receives a notification.

- No other user is notified by this event.

### **11.4 Task Approved Notification**

When the creator approves a completed day:

- The assignee receives a notification.

### **11.5 Task Moved Notification**

When a day is moved to another date, the assignee is notified only if:

- The new date is a working day.

- The assignee has already checked in on that date.

## **12. Task List and Filters**

The task list supports the following filters and search options:

**Search:**

- Task Title.

- Assignee Name.

**Filters:**

- Assignee.

- Site.

- Task Type.

- Active or Inactive.

- Date Range.

- Creator Name.

- Tasks with a Completed day waiting for approval.

**Date Range Rule:**

The date filter displays tasks whose date range overlaps the selected dates.

### **12.1 Export Options**

Anyone who has permission to open the task list can export:

- Task list in Excel.

- Task list in PDF.

- Detailed export of an individual task's day records.

Admin and Sub Admin do not have a Task menu.

## **13. Panel-Wise Access and Permissions**

### **13.1 Company Panel**

**Available Web Menu:**

Tasks, containing:

1.  Task List.

2.  Task Penalties.

**Access Rules:**

- Security Company can always see the Tasks menu.

- Company Role can view the Task List when their role includes the Task List permission.

- Company Role can view the days of a task when their role includes the Scheduled-Day List permission.

- Company Role can view Task Penalties when their role includes the Penalty List permission.

**Task Badge:**

The menu badge counts completed task days that:

- Were created by the currently signed-in user.

- Are still waiting for approval.

**Available Actions:**

- Create tasks for Guards and Site Supervisors belonging to the company.

- Accept completed days only when the signed-in user created the task.

- Move overdue open days.

- Apply or waive incomplete-day decisions during payroll.

- Revoke an applied task penalty before salary is released.

### **13.2 Site Management Panel**

**Available Web Menu:**

Tasks, containing:

1.  Task List.

2.  Task Penalties.

**Access Rules:**

The list displays:

- Tasks stored on that site.

- Tasks assigned to Site Supervisors assigned to that site.

**Available Actions:**

- Create tasks for Guards on the site.

- Create tasks for Site Supervisors assigned to the site.

- Accept completed days only when Site Management created the task.

- Move overdue open days.

- Move skipped days.

- Export task information.

**Restrictions:**

- The pending-task badge is hidden on this panel.

- Site Management cannot Apply incomplete-day payroll decisions.

- Site Management cannot Waive incomplete-day payroll decisions.

- Site Management cannot Revoke incomplete-day payroll decisions.

### **13.3 Site Supervisor**

**Available Web Menu:**

Tasks.

**Access Rules:**

The list displays:

- Tasks for sites assigned to that supervisor.

- Tasks assigned directly to that supervisor.

**Available Actions:**

- Create tasks for Guards at assigned sites.

- Update their own assigned task days through the mobile application after checking in for that day.

- Accept a completed Guard task day only when they created that task.

- Move overdue open Guard task days.

- Move skipped days.

- Cancel skipped days according to the creator and permission rules.

**Task Badge:**

The menu badge counts:

- The supervisor's own open task days that are still within the deadline.

- Completed Guard task days created by that supervisor that are waiting for approval.

**Task Penalties:**

The Task Penalties section displays:

- The supervisor's own decisions.

- Decisions for Guards at sites assigned to that supervisor.

**Restrictions:**

- Site Supervisors cannot Apply incomplete-day payroll decisions.

- Site Supervisors cannot Revoke incomplete-day payroll decisions.

### **13.4 Guard**

**Available Menu:**

Tasks in the mobile application.

**Access Rules:**

- Guards cannot create tasks.

- Guards cannot accept completed tasks.

- The list displays only their own working task days.

- A task day becomes visible only after check-in on that day.

- Leave, holiday, and week-off days are hidden.

**Available Actions:**

- Update task status.

- Add or update notes.

- Upload or manage files while the task is In Progress.

- Open their own incomplete-task penalty records.

**Restrictions:**

- Guards cannot export the company task list.

- Guards cannot create tasks.

- Guards cannot approve tasks.

## **14. When a Person or Schedule Is Removed**

### **14.1 Guard Is Deleted**

When a Guard is deleted:

- All tasks assigned to that Guard are turned Inactive.

- Pending days are canceled.

- In Progress days are canceled.

- Rescheduled days are canceled.

- Completed days remain as history.

- The tasks are removed from active lists because the Guard is no longer active.

### **14.2 Guard's Schedule Is Canceled**

When a Guard's schedule is canceled:

- Tasks linked to that schedule are turned Inactive.

- Open task days linked to that schedule are canceled.

### **14.3 Site Supervisor Is Deleted**

When a Site Supervisor is deleted:

- Their tasks remain unchanged.

- Their open task days remain unchanged.

- A completed day that only that supervisor can accept remains waiting for approval.

### **14.4 Company Is Deleted**

When a company is deleted:

- Tasks created by people in that company are turned Inactive.

- Tasks assigned to people in that company are turned Inactive.

- These tasks are removed from the lists.

- Their associated day records are removed as well.

## **15. Summary of Key Business Rules**

| **Area**            | **Business Rule**                                                                |
|---------------------|----------------------------------------------------------------------------------|
| Task assignment     | One Guard or one Site Supervisor per task.                                       |
| Task creators       | Security Company, authorized Company Role, Site Management, and Site Supervisor. |
| Non-creators        | Admin, Sub Admin, and Guard.                                                     |
| Self-assignment     | Site Management and Site Supervisor cannot assign tasks to themselves.           |
| Task ownership      | Only the creator can edit, deactivate, or delete the task.                       |
| Task types          | Daily, Weekly, and One-Time.                                                     |
| Priority            | Low, Medium, High, Urgent; default Medium.                                       |
| Schedule            | Task dates must remain within one active schedule.                               |
| Day creation        | Each eligible working day gets its own record.                                   |
| Background job      | Runs every 30 minutes.                                                           |
| Initial status      | Pending.                                                                         |
| Visibility          | The assignee sees the day after checking in.                                     |
| Skipped days        | Full-day leave, holiday, or week-off.                                            |
| Half-day leave      | Does not skip the task day.                                                      |
| In Progress         | Optional note of 2–255 characters; photos can be added or removed.               |
| Completed           | Requires a note of 2–255 characters and at least one file.                       |
| Completion deadline | Guard: shift end plus auto-checkout grace; Supervisor: end of company day.       |
| Task approval       | Only the task creator can approve completed days.                                |
| Overdue days        | Authorized users can move overdue open days.                                     |
| Reminders           | Background job checks every 30 minutes.                                          |
| Incomplete day      | Pending, In Progress, or Rescheduled after its deadline.                         |
| Payroll action      | Apply, Waive, or Revoke an applied decision.                                     |
| Penalty module      | Task deductions are separate from the existing Penalty list.                     |
| Export              | Excel and PDF task list and individual task-day details.                         |
| Admin panel         | Admin and Sub Admin do not have a Task menu.                                     |
| History             | Task days retain their individual status-change history.                         |
| Deletion            | Tasks and days follow the ownership and status restrictions defined above.       |

# **SOS – Emergency Alert Management**

## **1. Overview**

An SOS is an emergency alert generated by a user in the field.

Each SOS alert is created and stored only once in the system. Admin, Company, Site Management, Site Supervisor, and Guard users can access the same alert from their respective panels or applications, based on their assigned permissions and access scope.

Each SOS alert stores the following information:

- Sender information.

- Associated company and site.

- Location coordinates and address.

- Optional emergency message.

- Alert creation date and time.

- Subsequent replies.

**Important Rules:**

- There is no approval or rejection process for SOS alerts.

- SOS alerts do not affect payroll calculations.

- Closing a screen or application does not delete an SOS alert.

- All alerts remain available in the SOS history along with their replies.

## **2. Who Can Send an SOS?**

The following user types are authorized to generate SOS alerts:

### **2.1 Guard**

- Can generate an SOS through the mobile application.

- Must be checked in before sending an SOS.

- The system identifies the associated site based on the following priority:

  1.  The site associated with the guard's currently open attendance.

  2.  If no attendance is open, the guard's assigned site is used.

### **2.2 Site Supervisor**

- Can generate an SOS through the mobile application.

- Check-in is not required.

- If the supervisor is assigned to only one site, that site is automatically associated with the SOS alert.

- If the supervisor is assigned to multiple sites, the SOS alert is stored against the supervisor without automatically selecting a single site.

### **2.3 Site Management**

- Can generate an SOS through the Site Management Web Panel.

- SOS creation is available from the SOS screen.

- Check-in is not required.

- The SOS alert is associated with the respective Site Management account.

- The location is captured using the browser's location services.

**Important:** The following users cannot generate SOS alerts:

- Admin

- Sub Admin

- Security Company

- Company Role

These users can only receive SOS notifications, view alerts, and reply to them based on their permissions.

## **3. Information Stored in an SOS Alert**

Whenever an SOS is generated, the system stores the following information:

### **3.1 Sender Information**

- Sender Name.

- Sender Profile Photo.

- User Type (Guard, Site Supervisor, or Site Management).

### **3.2 Company and Site Information**

- Associated Company.

- Site Management Account.

- Associated Site.

- Site Supervisor, wherever identifiable.

### **3.3 Location Information**

- Address.

- Country.

- Latitude and Longitude coordinates received from the sender's device.

**Validation Rule:**

- Address is mandatory.

- Country is mandatory.

- Location coordinates are captured and stored with the alert.

### **3.4 Emergency Message**

- An optional message can be included when generating an SOS alert.

- However, if the same person generates a third SOS within 5 minutes, providing a message becomes mandatory.

### **3.5 Alert Type and Time**

- Every SOS alert is stored under the Emergency type.

- The system records the date and time when the alert is generated.

## **4. SOS Notification Process**

When an SOS alert is generated, the system sends notifications to the relevant users.

The original sender does not receive a notification for their own SOS alert.

All other relevant users receive:

- In-app notifications.

- Real-time updates when they are signed in.

### **4.1 Common Notifications**

Every SOS alert notifies the following users:

1.  Security Company.

2.  All Active Company Role.

3.  All Active Admin Users.

4.  All Active Sub Admin Users.

### **4.2 Site-Level Notifications**

When the associated site is identified, additional notifications are sent based on the sender's user type.

**A. When a Guard Sends an SOS**

The following users receive notifications:

- Guards assigned to that site.

- Site Supervisors assigned to that site.

- The respective Site Management account.

**B. When a Site Supervisor Sends an SOS**

If the supervisor is assigned to a single site, the following users receive notifications:

- Guards assigned to that site.

- The respective Site Management account.

- Other Site Supervisors assigned to that site.

If the supervisor is assigned to multiple sites:

- A single site is not automatically selected.

- Site-level recipients are not selected automatically.

**C. When Site Management Sends an SOS**

The following users receive notifications:

- Site Supervisors assigned to that site.

- Guards assigned to that site.

**Special Condition:**

Other Site Management accounts do not receive notifications when one Site Management account generates an SOS alert.

## **5. Common SOS Screen Functionality**

The SOS list and alert details follow common rules across all panels.

### **5.1 SOS List**

- Alerts are displayed in descending order of creation time (newest first).

- Users can filter alerts using:

  - Start Date.

  - End Date.

- Users with access to the SOS list can open individual alerts.

- The information displayed is restricted according to the user's access permissions and associated company or site.

### **5.2 Reply to an SOS Alert**

- Users with the required access can reply to an SOS alert.

- Reply length must be between 2 and 255 characters.

- The original sender cannot reply to their own SOS alert.

- Replies are stored against the respective SOS alert.

**Reply Notifications:**

When a reply is submitted:

1.  The original SOS sender receives a notification.

2.  Signed-in Admin users receive real-time updates.

3.  The associated company receives real-time updates.

### **5.3 Export SOS History**

Users who have access to the SOS list can export SOS history in the following formats:

- Excel.

- PDF.

The exported records must respect the same Start Date and End Date filters applied to the SOS list.

### **5.4 Live SOS Dashboard Card**

The Web Dashboard and Mobile Home Screen display a live SOS card for alerts generated within the last 10 minutes.

**Live Card Rules:**

- Newly generated SOS alerts appear automatically.

- The card displays alerts from the last 10 minutes.

- After 10 minutes, the alert is removed from the live card.

- Removing an alert from the live card does not delete it from the SOS history.

- Users can still access older alerts from the SOS list, subject to their permissions.

## **6. Panel-Wise SOS Access and Permissions**

Each user type has different access permissions based on their role and associated company or site.

### **6.1 Admin Panel**

**Access Location:** Web Panel → SOS

**Permissions and Functionality:**

- Admin can access SOS alerts from all companies across the platform.

- Admin can view the complete SOS list and individual alert details.

- Admin can reply to any company's SOS alert.

- Admin cannot generate an SOS alert.

- Admin can export SOS history in Excel and PDF formats.

- The Admin Dashboard displays the live SOS card.

**Sub Admin Access:**

- A Sub Admin can access the SOS module only if the assigned role includes SOS List Permission.

- Authorized Sub Admin users can view and reply to SOS alerts from all companies.

- Sub Admin users cannot generate SOS alerts.

### **6.2 Company Panel**

**Access Location:**

- Web Panel → SOS.

- Mobile Application → SOS History.

**Permissions and Functionality:**

- The Security Company always has access to the SOS module.

- Company Role can access the SOS module only if their assigned role includes SOS List Permission.

- The SOS list displays alerts belonging to that particular company only.

- Authorized users can view individual SOS alerts.

- Authorized users can reply to SOS alerts.

- Company users cannot generate SOS alerts.

- The Company Web Dashboard displays the live SOS card.

### **6.3 Site Management Panel**

**Access Location:** Web Panel → SOS

**Permissions and Functionality:**

- Site Management can generate SOS alerts from the SOS screen.

- The SOS list displays alerts associated with that particular site only.

- Site Management can view individual SOS alerts.

- Site Management can reply to alerts associated with their site.

- Site Management cannot reply to an SOS alert generated by their own account.

- The Site Management Dashboard displays the live SOS card.

### **6.4 Site Supervisor**

**Access Location:** Mobile Application

**Permissions and Functionality:**

- Site Supervisors can generate SOS alerts through the mobile application.

- SOS History is available in the mobile application.

- The small Web Panel menu does not include the SOS module.

- The SOS list displays:

  - Alerts where the supervisor is recorded as the sender or associated supervisor.

  - Alerts belonging to sites assigned to that supervisor.

- Site Supervisors can reply to other users' SOS alerts.

- Site Supervisors cannot reply to their own SOS alerts.

- The Mobile Home Screen displays the live SOS card.

### **6.5 Guard**

**Access Location:** Mobile Application

**Permissions and Functionality:**

- Guards can generate SOS alerts only after check-in.

- SOS History is available in the mobile application.

- The SOS list displays:

  1.  Alerts generated by the respective guard.

  2.  Alerts associated with the guard's current site.

- The current site is identified using the following priority:

  1.  The site associated with the guard's open attendance.

  2.  If no attendance is open, the guard's assigned site.

- Guards can reply to another user's SOS alert associated with the same site.

- Guards cannot reply to their own SOS alerts.

- The Mobile Home Screen displays the live SOS card.

- Guards can export their accessible SOS history.

## **7. Summary – SOS Access and Permissions**

The following table summarizes SOS functionality across different user types.

| **User Type**    | **Send SOS**         | **View SOS**                        | **Reply**                 | **Export**                | **Live Card**     |
|------------------|----------------------|-------------------------------------|---------------------------|---------------------------|-------------------|
| Admin            | No                   | All Companies                       | Yes                       | Yes                       | Yes               |
| Sub Admin        | No                   | All Companies (Permission Required) | Yes (Permission Required) | Yes (Permission Required) | Admin Dashboard   |
| Security Company | No                   | Own Company                         | Yes                       | Yes                       | Yes               |
| Company Role     | No                   | Own Company (Permission Required)   | Yes (Permission Required) | Yes (Permission Required) | Company Dashboard |
| Site Management  | Yes                  | Own Site                            | Yes (Except Own Alert)    | Yes                       | Yes               |
| Site Supervisor  | Yes                  | Own Alerts and Assigned Sites       | Yes (Except Own Alert)    | Yes                       | Yes               |
| Guard            | Yes (After Check-in) | Own Alerts and Current Site         | Yes (Except Own Alert)    | Yes                       | Yes               |

**Important Notes:**

1.  All SOS alerts are stored centrally and shared across panels based on access permissions.

2.  The original sender cannot reply to their own SOS alert.

3.  The sender does not receive a notification for their own SOS alert.

4.  Admin and Sub Admin users cannot generate SOS alerts.

5.  Company users can access only their company's SOS alerts.

6.  Site Management users can access only their site's SOS alerts.

7.  Site Supervisors and Guards can access alerts based on their respective sender and site associations.

8.  The live SOS card displays alerts for only 10 minutes, but the complete SOS history remains available.

# **Account Deletion – Request and Approval Management**

## **1. Overview**

Account deletion is handled through a request-and-approval process.

When a user wants to delete their account, they must open the **Delete Account** option and enter **DELETE** to confirm the request.

Submitting a deletion request does not immediately deactivate the account. The account remains active, and the user can continue accessing the platform until the authorized person approves the request.

The following user types can submit account deletion requests:

- Guard

- Site Management

- Site Supervisor

- Company Role

- Security Company

- Sub Admin

**Important:** The platform Admin cannot submit an account deletion request for their own Admin account.

### **1.1 General Account Deletion Rules**

The following rules apply to all account deletion requests:

1.  The user must enter **DELETE** to confirm the deletion request.

2.  A submitted request does not immediately deactivate the account.

3.  The account remains active until an authorized person approves the request.

4.  A user can have only one pending account deletion request at a time.

5.  Nobody can approve or reject their own account deletion request.

6.  A rejection must include a written reason.

7.  Once a request is approved or rejected, it becomes final and cannot be modified.

8.  The requester receives a notification after the approval or rejection decision.

9.  If a request is rejected, the notification must include the rejection reason.

10. A user whose request is rejected can submit a new deletion request if required.

## **2. Account Deletion Request Routing**

Each account deletion request follows a specific approval workflow depending on the user type.

### **2.1 Guard**

- The request is reviewed by the Site Supervisor first.

- After Site Supervisor approval, it moves to the Company for final approval.

- If the site does not have an assigned supervisor, the request moves directly to the Company.

- If the request remains pending with the supervisor beyond the configured company time limit, it is automatically escalated to the Company.

- The default escalation time limit is 48 hours.

- The Company can modify this time limit through Company Settings.

### **2.2 Site Management**

- The request goes directly to the Company.

- The Security Company or authorized Company Role can review the request.

### **2.3 Site Supervisor**

- The request goes directly to the Company.

- Another Site Supervisor does not review the request.

- The Security Company or authorized Company Role can review the request.

### **2.4 Company Role**

- The request goes directly to the Security Company.

- Other Company Role members are not notified.

- Other Company Role members cannot approve or reject another Company Role member's deletion request.

### **2.5 Company Account**

- The request goes to the Admin Panel.

- All active Admin users and all active Sub Admin users receive a notification.

- The request does not go to any Site Supervisor or intermediate company user.

- There is no automatic escalation timer.

### **2.6 Sub Admin**

- The request goes directly to the platform Admin.

- Only active Admin users are notified.

- Other Sub Admin users are not notified.

- The request does not go to any company.

## **3. Guard Account Deletion**

### **3.1 Submit Deletion Request**

The Guard can submit an account deletion request through the mobile application.

**Request Process:**

1.  The Guard opens the **Delete Account** option.

2.  The Guard enters **DELETE** to confirm the request.

3.  The system creates an account deletion request.

4.  The request is associated with the Guard's company and site.

5.  The Guard's account remains active.

6.  The request is forwarded to the Site Supervisor for initial review.

### **3.2 Site Supervisor Review**

When the site has an assigned Site Supervisor:

- Every Site Supervisor assigned to that site receives a notification.

- The Company does not receive the request at this stage.

- The Site Supervisor can review the request from **Account Delete Request** in the mobile application.

**A. Supervisor Rejects the Request**

- A rejection reason is mandatory.

- The request status changes to Rejected.

- The request process stops.

- The Guard's account remains active.

- The Guard receives a notification containing the rejection reason.

**B. Supervisor Approves the Request**

- The Guard's account remains active.

- The request moves to the Company for final approval.

- The Security Company receives a notification.

- Company Role whose roles include Account Delete List Permission receive a notification.

- The request becomes available for company-level review.

### **3.3 Automatic Escalation to Company**

A Guard's deletion request moves directly to the Company without a Site Supervisor decision under the following conditions:

1.  The site does not have an assigned Site Supervisor when the Guard submits the request.

2.  No Site Supervisor remains assigned to the site.

3.  The request remains pending with the Site Supervisor beyond the company's configured time limit.

**Default Escalation Time:** 48 Hours.

**Escalation Rules:**

- The Company receives a notification that the request has been escalated.

- The request becomes available for company-level review.

- After escalation, the Site Supervisor can no longer approve or reject the request.

- Only the Company can take the final decision.

### **3.4 Company-Level Approval**

The Company can review the Guard's deletion request through:

**Company Panel → Account Delete Request → Employee List**

The following users can take action:

1.  Security Company.

2.  Company Role with Account Delete List Permission and both Approve and Reject Permissions.

They can take action only when:

- The Site Supervisor has approved the request; or

- The request has been automatically escalated to the Company.

**A. Company Rejects the Request**

- A rejection reason is mandatory.

- The request status changes to Rejected.

- The Guard's account remains active.

- The Guard receives a notification containing the rejection reason.

**B. Company Approves the Request**

Before approving, the system checks whether the Guard has any pending operations.

Approval is not allowed while any of the following items are pending:

- Pending Leave Request.

- Pending Manual Attendance Entry.

- Pending Attendance Approval.

- Pending Penalty.

All pending items must be cleared before the deletion request can be approved.

### **3.5 Actions After Guard Account Deletion**

Once the Guard's deletion request is approved, the system performs the following actions:

1.  Deactivates the Guard's account.

2.  Signs out the Guard immediately.

3.  Stops the Guard's chat functionality.

4.  Blocks future login access.

5.  Removes the Guard's individual grace settings.

6.  Marks the Guard's tasks as inactive.

7.  Cancels open task days.

8.  Rejects any pending profile update request.

9.  Closes open support tickets filed by the Guard.

10. Closes open complaints filed by the Guard.

11. Sends a notification to the Guard confirming that the account has been deleted.

**Data Retention:**

The following information remains available in the system:

- Work Schedule.

- Assigned Assets.

- Salary Records.

- Previous Attendance Records.

**Important:** Site Management cannot approve or reject a Guard's account deletion request.

## **4. Site Management Account Deletion**

### **4.1 Submit Deletion Request**

Site Management can submit an account deletion request through the Site Management Web Panel.

**Request Process:**

1.  Site Management opens the **Delete Account** option.

2.  The user enters **DELETE** to confirm the request.

3.  The system creates the deletion request.

4.  The Site Management account remains active.

5.  The request goes directly to the Company.

6.  There is no Site Supervisor approval step.

The following users receive notifications:

- Security Company.

- Company Role with Account Delete List Permission.

The Company can review the request through:

**Company Panel → Account Delete Request → Site Management**

### **4.2 Company Decision**

**A. Company Rejects the Request**

- A rejection reason is mandatory.

- The Site Management account remains active.

- The request status changes to Rejected.

- Site Management receives a notification containing the rejection reason.

**B. Company Approves the Request**

Once approved, the system performs the following actions:

1.  Deactivates the respective Site Management account.

2.  Signs out the user immediately.

3.  Stops the account's chat functionality.

4.  Blocks future login access.

5.  Removes the grace settings associated with that site.

6.  Closes open support tickets filed by that Site Management account.

7.  Closes open complaints filed by that Site Management account.

**Data Retention and Impact:**

- Guards assigned to the site remain active.

- Site Supervisors assigned to the site remain active.

- Existing guard and supervisor schedules remain unchanged.

**Important:** Site Management cannot approve or reject any account deletion request, including its own request.

## **5. Site Supervisor Account Deletion**

### **5.1 Submit Deletion Request**

The Site Supervisor can submit an account deletion request through the mobile application.

**Request Process:**

1.  The Site Supervisor opens the **Delete Account** option.

2.  The supervisor enters **DELETE** to confirm the request.

3.  The system creates the deletion request.

4.  The supervisor's account remains active.

5.  The request goes directly to the Company.

6.  Another Site Supervisor does not review the request.

The following users receive notifications:

- Security Company.

- Company Role with Account Delete List Permission.

The Company reviews the request through:

**Company Panel → Account Delete Request → Site Supervisor**

### **5.2 Company Decision**

**A. Company Rejects the Request**

- A rejection reason is mandatory.

- The Site Supervisor's account remains active.

- The request status changes to Rejected.

- The Site Supervisor receives a notification containing the rejection reason.

**B. Company Approves the Request**

Once approved, the system performs the following actions:

1.  Deactivates the respective Site Supervisor account.

2.  Signs out the supervisor immediately.

3.  Stops the supervisor's chat functionality.

4.  Blocks future login access.

5.  Closes open support tickets filed by that supervisor.

6.  Closes open complaints filed by that supervisor.

**Impact on Other Users:**

- Other Site Supervisors assigned to the same site remain active.

- Guards assigned to the site remain active.

- Existing guard schedules remain unchanged.

- If a Guard deletion request is pending with the deleted supervisor, the request remains available to another supervisor assigned to that site.

- If no supervisor remains assigned to the site, the pending Guard deletion request is automatically moved to the Company.

**Important:**

A Site Supervisor can still approve or reject Guard deletion requests for sites to which they are assigned.

However, a Site Supervisor cannot approve or reject their own account deletion request.

## **6. Company Role Account Deletion**

### **6.1 Submit Deletion Request**

Company Role can submit an account deletion request through the Company Panel.

**Request Process:**

1.  Company Role opens the **Delete Account** option.

2.  The user enters **DELETE** to confirm the request.

3.  The system creates the deletion request.

4.  The staff account remains active.

5.  The request goes directly to the Security Company.

6.  Other Company Role members are not notified.

7.  Other Company Role members cannot approve or reject another Company Role member's deletion request.

The Security Company reviews the request through:

**Company Panel → Account Delete Request → Company Role**

### **6.2 Security Company Decision**

**A. Security Company Rejects the Request**

- A rejection reason is mandatory.

- The staff account remains active.

- The request status changes to Rejected.

- The respective staff member receives a notification containing the rejection reason.

**B. Security Company Approves the Request**

Once approved, the system performs the following actions:

1.  Deactivates the respective Company Role account.

2.  Signs out the staff member immediately.

3.  Stops the staff member's chat functionality.

4.  Blocks future login access.

**Impact on Other Users:**

The following remain unaffected:

- Company account.

- Existing sites.

- Site Supervisors.

- Guards.

- Other Company Role accounts.

### **6.3 Company Role Permissions for Account Deletion Requests**

Company Role with Account Delete List Permission can access:

- Employee Requests.

- Site Management Requests.

- Site Supervisor Requests.

Company Role with both Account Delete List Permission and Approve / Reject Permissions can decide:

- Guard account deletion requests.

- Site Management account deletion requests.

- Site Supervisor account deletion requests.

**Restrictions:**

Company Role cannot approve or reject:

- Security Company account deletion requests.

- Another Company Role member's account deletion request.

- Sub Admin account deletion requests.

Only the Security Company can approve or reject another Company Role member's account deletion request.

## **7. Company Account Deletion**

### **7.1 Submit Deletion Request**

The Security Company can submit an account deletion request through the Company Panel.

**Request Process:**

1.  The Security Company opens the **Delete Account** option.

2.  The Security Company enters **DELETE** to confirm the request.

3.  The system creates the company deletion request.

4.  The company remains active.

5.  The Security Company and associated users can continue using the platform until approval.

6.  The request appears in the Admin Panel under:  
    > **Account Delete Request → Company List**

**Notifications:**

- All active Admin users receive a notification.

- All active Sub Admin users receive a notification.

### **7.2 Who Can Approve or Reject?**

The following users are authorized to decide a Company Account Deletion Request:

1.  Platform Admin.

2.  Sub Admin.

**Sub Admin Restrictions:**

- Sub Admin can access the Company List on the Account Delete Request screen.

- Sub Admin cannot approve or reject another Sub Admin's account deletion request.

- No user can approve or reject their own deletion request.

### **7.3 Admin / Sub Admin Rejects the Request**

- A rejection reason is mandatory.

- The company remains active.

- The Security Company can continue accessing the platform.

- The request status changes to Rejected.

- The Security Company receives a notification containing the rejection reason.

- The rejected request cannot be approved later.

- The Security Company must submit a new request if deletion is still required.

### **7.4 Admin / Sub Admin Approves the Request**

Company deletion affects the entire company and all users associated with it.

Once approved, the system performs the following actions:

**A. Company and User Deactivation**

The following accounts are deactivated:

1.  Security Company.

2.  All Company Role.

3.  All Site Management accounts.

4.  All Site Supervisor accounts.

5.  All Guard accounts.

**B. Guard Account Cleanup**

Each Guard is deactivated using the same cleanup process as an individual Guard account deletion, including:

- Deactivating the account.

- Signing out the Guard.

- Blocking future login access.

- Stopping chat functionality.

- Removing individual grace settings.

- Marking tasks as inactive.

- Cancelling open task days.

- Rejecting pending profile update requests.

- Closing open support tickets.

- Closing open complaints.

**C. Site Management Cleanup**

For every site:

- The site's grace settings are removed.

- Open support tickets filed by the Site Management account are closed.

- Open complaints filed by the Site Management account are closed.

**D. Site Supervisor Cleanup**

For every Site Supervisor:

- Open support tickets filed by the supervisor are closed.

- Open complaints filed by the supervisor are closed.

**E. Final Account Deactivation**

- Chat functionality stops for all associated users.

- All associated users are signed out.

- Login access is blocked for all associated users.

- The Security Company receives a notification confirming that the company account has been deleted.

**Important Exception:**

Unlike individual Guard account deletion, company account deletion does not wait for the following pending items to be cleared:

- Pending Leave Requests.

- Pending Manual Attendance Entries.

- Pending Attendance Approvals.

- Pending Penalties.

The company deletion approval proceeds without requiring individual clearance of these pending items.

## **8. Sub Admin Account Deletion**

### **8.1 Submit Deletion Request**

A Sub Admin can submit an account deletion request through the Admin Panel.

**Request Process:**

1.  The Sub Admin opens the **Delete Account** option.

2.  The Sub Admin enters **DELETE** to confirm the request.

3.  The system creates the deletion request.

4.  The Sub Admin account remains active.

5.  Only active Admin users receive notifications.

6.  Other Sub Admin users are not notified.

7.  The request does not go to any company.

The platform Admin can review the request through:

**Admin Panel → Account Delete Request → Sub Admin List**

**Sub Admin Access Restrictions:**

- The Sub Admin menu displays only the Company List.

- Sub Admin users cannot access the Sub Admin List.

- A Sub Admin cannot approve or reject their own request.

- A Sub Admin cannot approve or reject another Sub Admin's request.

### **8.2 Who Can Approve or Reject?**

Only the platform Admin can approve or reject a Sub Admin account deletion request.

### **8.3 Admin Rejects the Request**

- A rejection reason is mandatory.

- The Sub Admin account remains active.

- The request status changes to Rejected.

- The Sub Admin receives a notification containing the rejection reason.

- The Sub Admin can submit a new deletion request later.

### **8.4 Admin Approves the Request**

Once approved, the system performs the following actions:

1.  Deactivates only the respective Sub Admin account.

2.  Signs out the Sub Admin immediately.

3.  Stops the Sub Admin's chat functionality.

4.  Blocks future login access.

**Important:** The following remain unaffected:

- Other Admin accounts.

- Other Sub Admin accounts.

- All company accounts.

- Company Role.

- Site Management accounts.

- Site Supervisor accounts.

- Guard accounts.

## **9. Account Deletion Approval Summary**

The following table summarizes the approval responsibilities for each account type.

| **Account Type** | **First-Level Review**        | **Final Approval**                         |
|------------------|-------------------------------|--------------------------------------------|
| Guard            | Site Supervisor (if assigned) | Security Company / Authorized Company Role |
| Site Management  | Not Applicable                | Security Company / Authorized Company Role |
| Site Supervisor  | Not Applicable                | Security Company / Authorized Company Role |
| Company Role     | Not Applicable                | Security Company Only                      |
| Company          | Not Applicable                | Platform Admin / Sub Admin                 |
| Sub Admin        | Not Applicable                | Platform Admin Only                        |

**Note:** A Guard request moves directly to the Company if no supervisor is assigned or the configured escalation time limit is exceeded.

## **10. Pending** 

###  **Handle All Pending Requests Before Account Deletion**

Before permanently deactivating or closing an account, the system should identify and handle all pending requests and related operations associated with that account.

The pending items may vary depending on the panel. The following list is provided for reference only and may differ across panels:

- Pending Leave Requests.

- Pending Attendance Requests.

- Pending Manual Attendance Entries.

- Pending Penalty Requests.

- Pending Profile Update Requests.

- Pending Account Deletion Requests.

- Other pending approval workflows.

# **Guard Profile Update Request – Requirements & Workflow**

## **1. Overview**

A Profile Update Request is submitted by a Guard who wants to change their own profile information.

The requested changes are stored in a separate request record. The Guard's profile is not updated until the Company approves the request.

The Company, Site Management, Site Supervisor, and Guard can access the same request from their respective panels, subject to their permissions.

Each request stores:

- The Guard who submitted the request.

- The Company and Site associated with the request.

- The current value of each changed field.

- The requested value of each changed field.

- The overall request status.

- The Site Supervisor decision status.

- The Company decision status.

- Who performed each action and when.

- The rejection reason, if applicable.

- The escalation time, if applicable.

- Whether the request was later moved to another site.

The profile is not updated during the site-level approval step. There is no payroll impact.

Closing a screen does not delete the request. The request remains in the list with its final decision.

## **2. Only Guard Can Send a Profile Update Request**

### **2.1 Guard**

- Only the Guard can submit a request.

- The request is submitted from the mobile app using **Edit Profile**.

- Only fields that have actually changed are included in the request.

- A new profile photo is checked for a detectable face on the phone and checked again before the request is stored.

- Attendance continues using the current profile photo until the Company approves the new photo.

### **2.2 One Open Request Rule**

A Guard can have only one open profile update request.

- If the Guard submits another request while the existing request is still waiting for the site, the existing request is updated.

- If the existing request has been escalated to the Company, the same request is updated.

- The Guard cannot change the request after the Site Supervisor has approved it and it is waiting for the Company.

- After a request is Approved or Rejected, the Guard can submit a new request.

### **2.4 Submission Validation**

The following conditions must be satisfied:

- The Guard account must be active.

- The request must be associated with a site.If the system cannot identify a site, the request is refused.

- Submitting values that are already present on the profile is refused because there is no change.

- Submitting values that are already present in the open request is refused because there is no change.

- A second save attempt at the same moment is refused.

## **3. Fields That Can Be Changed**

The request stores both the current value and the requested value for every changed field.

Fields that have not changed are not stored in the request.

The Guard's Edit Profile screen sends the identity and document fields listed below. Present Address and Permanent Address, including country, state, and city, are also stored in the same request when included.

### **3.1 Profile Fields and Validation**

| **Field**       | **Validation Rules**                                                                               |
|-----------------|----------------------------------------------------------------------------------------------------|
| Name            | 2 to 50 characters; letters and spaces only.                                                       |
| Email           | Valid email address; maximum 100 characters; must not already be used by another account.          |
| Mobile          | 8 to 20 characters; must be a valid number and must not already be used by another account.        |
| Profile Photo   | New photo must contain a detectable face.                                                          |
| Gender          | Male, Female, or Other.                                                                            |
| Date of Birth   | Must be a date in the past.                                                                        |
| Height          | Numeric value up to 300.                                                                           |
| Weight          | Numeric value up to 500.                                                                           |
| Nationality     | Must be selected from the country list.                                                            |
| Civil ID        | Up to 12 digits. If a Civil ID is submitted, an expiry date is required and cannot be in the past. |
| Passport        | 5 to 20 letters and numbers. The expiry date cannot be in the past.                                |
| Driving Licence | 5 to 30 letters, numbers, or hyphens. The expiry date cannot be in the past.                       |
| Qualification   | 2 to 100 characters.                                                                               |
| Experience      | 0 to 60 years.                                                                                     |

### **3.2 Address Fields**

The request can also include:

- Present Address.

- Present Address Country.

- Present Address State.

- Present Address City.

- Permanent Address.

- Permanent Address Country.

- Permanent Address State.

- Permanent Address City.

These fields are stored in the same request when included.

### **3.3 Additional Request Information**

The request also stores:

- Company.

- Site.

- Overall status.

- Site status.

- Company status.

- Person who performed each action.

- Action date and time.

- Rejection reason.

- Escalation time.

- Previous site, if the request later moves to another site.

## **4. How the Request's Site Is Determined**

The system identifies the site using the following priority:

### **4.1 Schedule That Covers the Current Time**

- If the Guard has a schedule covering the moment the request is submitted, the site associated with that schedule is stored.

### **4.2 Most Recent Finished Schedule**

- If there is no schedule covering the current time, the site of the most recently finished schedule is stored.

### **4.3 Home Site**

- If the Guard has never had a schedule, the Guard's home site is stored.

- If none of these site details are available, the request is refused.

### **4.4 Site-Level Ownership**

- The request belongs to the site, not to an individual Site Supervisor.

- Any active Site Supervisor assigned to that site can review and act on the request.

## **5. Notifications When a Request Is Submitted**

Notifications are sent in the following situations:

### **5.1 Site Has Active Site Supervisors**

- Every active Site Supervisor assigned to the site receives an in-app notification asking them to review the request.

- Site Management is not notified.

- The Company is not notified at this stage.

### **5.2 Site Has No Active Site Supervisor**

- The request is escalated to the Company immediately.

- The Security Company receives a notification that the request was escalated because no Site Supervisor is assigned.

## **6. Profile Update Request Approval and Rejection Workflow**

There are two approval steps:

1.  Site Supervisor decision.

2.  Company decision.

The profile is updated only after the Company approves the request.

A rejection reason must contain between 10 and 250 characters.

### **6.1 Site Supervisor – Approve**

The Site Supervisor can approve a request under the following conditions:

- The action must be performed from the mobile app.

- The Site status must still be Pending.

- The Site Supervisor must be assigned to the site associated with the request.

- The request must not have been escalated.

- The Site Supervisor cannot act on the same request twice.

After approval:

- The Site status becomes **Approved**.

- The overall request remains open.

- The request moves to the Company for final approval.

- The Security Company is notified.

- Every Company Role user whose role includes the Profile Update Request List Permission is notified.

- The Guard is not notified at this stage.

### **6.2 Duplicate Email or Mobile Validation During Site Approval**

When the Site Supervisor approves a request, the system checks whether another open request already contains the same email or mobile number.

If another open request contains the same email:

- The other request is rejected.

- The reason is stored as: "Email is already taken by another user."

If another open request contains the same mobile number:

- The other request is rejected.

- The reason is stored as: "Mobile number is already taken by another user."

### **6.3 Site Supervisor – Reject**

The Site Supervisor can reject a request only while its Site status is Pending.

After rejection:

- A rejection reason is mandatory.

- The request is closed.

- The Guard receives a notification containing the rejection reason.

- The Company is not asked to approve the request.

- The Guard's profile remains unchanged.

### **6.4 Company – Approve**

The Company can approve a request when:

- The Site has approved it; or

- The request has been escalated to the Company.

Authorized users:

- Security Company.

- Company Role with the **Profile Update Status Action Permission**.

Approval can be performed from:

- Company web panel.

- Company mobile app.

After approval, the requested values are written to the Guard's account and profile.

**Fields saved on the account:**

- Name.

- Email.

- Mobile.

- Profile Photo.

- Permanent Address.

**Fields saved on the Guard profile:**

- Gender.

- Date of Birth.

- Height.

- Weight.

- Nationality.

- Civil ID.

- Passport.

- Driving Licence.

- Qualification.

- Experience.

- Present Address.

Additional validation:

- Email is checked again and must still be unused.

- Mobile is checked again and must still be unused.

After successful approval:

- The overall request status becomes **Approved**.

- The Guard receives a notification that their profile has been updated.

### **6.5 Company – Reject**

The Company can reject a request after it has been approved by the site or escalated.

After rejection:

- A rejection reason is mandatory.

- The request is closed.

- The Guard receives a notification containing the rejection reason.

- The Guard's profile remains unchanged.

- The previous Site decision remains unchanged.

### **6.6 Common Action Validation**

An action is refused if:

- The Company is no longer active.

- The Site is no longer active.

- The Guard is no longer active.

- The request has already been closed.

If two users attempt to act on the same request at the same time:

- The first valid action is processed.

- The second user is informed that the request has already been processed.

**Web Panel Behaviour:**

- Approval requires confirmation before submission.

- Reject requires the user to enter the rejection reason first.

## **7. Automatic Escalation to the Company**

A background job checks requests every 30 minutes.

A request is escalated when it is still open and its Site status is Pending, and either of the following conditions is met.

### **7.1 Profile Update Threshold Exceeded**

The Company configures **Profile Update Threshold** under Common Settings.

| **Setting** | **Value**               |
|-------------|-------------------------|
| Default     | 2880 minutes (48 hours) |
| Minimum     | 30 minutes              |
| Maximum     | 10080 minutes (7 days)  |

- The timer starts when the request is created.

- If the configured threshold is exceeded without a site decision, the request is escalated.

### **7.2 No Active Site Supervisor**

The request is also escalated when the site has no active Site Supervisor.

This applies in both situations:

- No active Site Supervisor is assigned when the request is submitted.

- The assigned Site Supervisor is removed after submission but before the threshold is reached.

### **7.3 Escalation Behaviour**

When a request is escalated:

- The Site status becomes **Escalated**.

- The escalation time is recorded.

- The request remains open for the Company.

- The Site Supervisor can no longer approve or reject it.

- The Security Company receives a notification.

- Company Role are not notified by this background job.

- Company Role can see the request in the list if their role includes the Profile Update Request List Permission.

## **8. When the Guard's Schedule Starts at Another Site**

A background job runs every 30 minutes and performs this check once per company per local day.

When a Guard has a schedule starting that day at a site different from their home site:

1.  The Guard's home site is updated to the scheduled site.

2.  An open request that is still Pending at the old site and has not been escalated moves to the new site.

3.  The previous site is retained in the request.

4.  The new site's Site Supervisors are notified and asked to review the request.

The following requests are not moved:

- Requests that have already been escalated.

- Requests that have already been approved by the site.

## **9. What Each Panel Can See**

### **9.1 Common List Behaviour**

The Profile Update Request list follows these rules:

- Requests are displayed first.

- Search is available by Guard name.

- Requests can be filtered by creation date.

- Requests can be filtered by Site status.

- Requests can be filtered by Company status.

Opening a request displays:

- Each changed field.

- The current value.

- The requested value.

- Rejection reason, if available.

- The person who approved or rejected the request, when known.

- The date and time of the action, when known.

### **9.2 Request Statuses**

**Overall Request Status:**

- Pending.

- Approved.

- Rejected.

The request remains open while the overall status is Pending. It is closed when the overall status becomes Approved or Rejected.

**Site Status:**

- Pending.

- Approved.

- Rejected.

- Escalated.

**Company Status:**

- Pending.

- Approved.

- Rejected.

## **10. Panel-Wise Access and Permissions**

### **10.1 Admin Panel**

- There is no Profile Update Request screen.

- Admin and Sub Admin do not receive notifications.

- Admin and Sub Admin cannot approve or reject requests.

### **10.2 Company Panel**

**Web Menu → Profile Update Requests**

The same request list is also available in the Company mobile app.

**Access Rules:**

- The Security Company always has access.

- Company Role can view the list only when their role includes the **Profile Update Request List Permission**.

- Company Role can approve or reject only when their role includes the **Profile Update Status Action Permission**.

**List Visibility:**

- The list displays requests belonging to that Company only.

- Only requests approved by the site or escalated to the Company are displayed.

- Requests still waiting for a Site Supervisor decision are not displayed.

- Requests rejected by the site are not displayed.

**Filters:**

- Site status: Approved and Escalated.

- Site filter.

**Dashboard Card:**

The Company web dashboard includes a **Pending Profile Requests** card.

- It counts requests waiting for the Company's decision.

- It does not count requests still waiting for the site.

- It does not count requests rejected by the site.

### **10.3 Site Management Panel**

**Web Menu → Profile Update Requests**

Access and functionality:

- The list displays requests belonging to that Site Management account's site only.

- Requests still waiting for a Site Supervisor decision are included.

- Site Management can open and view a request.

- Site Management cannot approve or reject a request.

- There is no pending count on the menu.

- There is no dashboard card.

### **10.4 Site Supervisor**

**Mobile App**

Access and functionality:

- The list displays requests for sites assigned to the Site Supervisor.

- The Site Supervisor can approve or reject a request while its Site status is Pending.

- The menu count displays the number of requests waiting for the Site Supervisor's action.

- The small web menu does not include this screen.

### **10.5 Guard**

**Mobile App**

Access and functionality:

- The Guard submits requests through **Edit Profile**.

- There is no Profile Update Request list in the Guard menu.

- An approval notification opens Edit Profile.

- A rejection notification opens the relevant request when the notification includes it, allowing the Guard to read the rejection reason.

## **11. What Happens When the Guard Is Removed?**

If a Guard is deleted or their account is deactivated while a request is open:

- The open request is automatically rejected.

- This also applies to requests that have already been escalated.

- The rejection reason is stored as: "Guard deactivated."

- The Guard's profile is not updated.

A pending Profile Update Request does not prevent the Company from deleting or deactivating the Guard.

However, the following pending records can still prevent deletion or deactivation:

- Pending Leave.

- Manual Attendance.

- Attendance Approval.

- Pending Penalty.

## **12. Summary of Key Business Rules**

| **Area**            | **Key Rule**                                                                                                         |
|---------------------|----------------------------------------------------------------------------------------------------------------------|
| Request creation    | Only an active Guard can submit a request from the mobile app.                                                       |
| Open request        | Only one open request is allowed per Guard.                                                                          |
| Request update      | The same request is updated while waiting for the site or after escalation.                                          |
| After site approval | The Guard cannot change the request while it is waiting for the Company.                                             |
| Profile update      | The Guard's profile changes only after Company approval.                                                             |
| Photo validation    | A new photo must contain a detectable face, checked on the phone and again before storage.                           |
| Site selection      | Current schedule site → most recent finished schedule site → home site.                                              |
| Site ownership      | The request belongs to the site, not to an individual Site Supervisor.                                               |
| Site approval       | Any active Site Supervisor assigned to the site can act while the Site status is Pending.                            |
| Company approval    | Only the Security Company or authorized Company Role can approve or reject.                                          |
| Escalation          | A background job checks every 30 minutes for threshold expiry or no active Site Supervisor.                          |
| Schedule change     | An open, non-escalated request still Pending at the old site moves when the Guard starts a schedule at another site. |
| Notifications       | Site Supervisors are notified on submission; the Security Company is notified after site approval or escalation.     |
| Payroll             | Profile Update Requests have no payroll effect.                                                                      |
| Request retention   | Closing the screen does not delete the request.                                                                      |
| Guard removal       | An open request is rejected with the reason "Guard deactivated."                                                     |

# **DELIVERY MODULE – REQUIREMENTS & WORKFLOW**

## **1. Overview**

A delivery is a parcel or other item logged at a site. Each delivery request is created once and can be accessed by different users through their respective panels, based on their permissions.

The delivery request stores:

- Created by (user who created the request).

- Company and site.

- Delivery type.

- Comment.

- Uploaded files.

- Optional expected delivery time.

- Assigned guard.

- Complete history of all actions performed.

### **Important Business Rules**

- A delivery request is stored only once.

- There is no Reject action.

- Delivery has no impact on payroll.

- Closing a screen does not delete the delivery request.

- Completed deliveries remain visible in the list.

- A completed delivery cannot be reopened or sent back.

- Only Site Management can approve and close a delivery.

- A Security company & Site Supervisor can only view delivery requests.

## **2. Who Can Create a Delivery?**

There are two types of delivery creation.

### **2.1 Guard – Walk-in Delivery**

- The guard creates a delivery from the mobile app under the Delivery menu.

- This is used when a parcel has already arrived at the site gate.

- The site is automatically taken from the guard's assigned site.

- A guard without an assigned site cannot create a delivery.

### **2.2 Site Management – Expected Delivery**

- Site Management creates a delivery from the web panel under the Delivery menu.

- This is used when a delivery is expected to arrive in the future.

- Site Management sets the expected date and time.

- Guards at that site are notified and asked to watch for the delivery.

- The site is automatically taken from the Site Management account.

### **2.3 Users Who Cannot Create a Delivery**

The following users cannot create delivery requests:

- Security Company.

- Company Role.

- Site Supervisor.

- Admin.

- Sub Admin.

These users can only view delivery requests according to their access.

**Important:** A Security Company, Company Role, Site Supervisor cannot approve or close a delivery. Only Site Management can perform these actions.

## **3. Delivery Types**

### **3.1 Overview**

A Delivery Type is a predefined name used to categorize deliveries, such as:

- Parcel.

- Food.

When a company uses the Delivery module for the first time, the system automatically adds Parcel and Food if that company does not already have any delivery types.

A new delivery can use only an active delivery type.

### **3.2 Security Company and Company Role**

Delivery Types can be managed from:

- Company Web Panel / Company Mobile App → Delivery → Delivery Types.

Security Company and Company Role can:

- Add a delivery type.

- Edit delivery type names.

- Activate or deactivate a delivery type.

There is no separate permission required to access this menu.

### **3.3 Delivery Type Fields and Validations**

Each delivery type contains names in four languages:

1.  English.

2.  Hindi.

3.  Arabic.

4.  Urdu.

For each language:

- Required.

- Minimum 2 characters.

- Maximum 50 characters.

- Must include at least one letter.

- Must start with a letter or number.

- Allowed characters include spaces, dots, underscores, and hyphens.

**Duplicate Validation:**

- The English name must be unique within the same company.

- Duplicate checking is case-insensitive.

- Different companies can use the same delivery type name.

### **3.4 Activate and Deactivate Rules**

- Deactivating a delivery type hides it from new delivery requests.

- Existing delivery requests retain their previously selected delivery type.

- A delivery type cannot be deleted from the screen.

- Guard, Site Management, and Site Supervisor can view active delivery types when creating or opening a delivery.

- They cannot add, edit, activate, or deactivate delivery types.

**Admin and Sub Admin:** No Delivery Types screen is available.

## **4. Delivery Request – Fields and Validations**

The delivery request stores the following information:

### **4.1 Origin**

The origin identifies how the delivery was created:

- Guard-created request: Walk-in.

- Site Management-created request: Expected.

### **4.2 Company and Site**

- Stores the company that owns the site.

- Stores the site associated with the delivery.

- The site cannot be changed after creation.

### **4.3 Guard**

- For a Walk-in delivery, the reporting guard is stored immediately.

- For an Expected delivery, the guard field remains empty until a guard accepts the request.

### **4.4 Delivery Type**

- One active delivery type must be selected.

- The type must be active at the time of creation.

### **4.5 Comment**

- Required when creating a delivery request.

- Required again when a guard marks an expected delivery as Received.

- Maximum 2,000 characters.

- Accept and Close actions can include a comment.

- Approve requires a comment.

### **4.6 Files**

- Required when creating a delivery request.

- Required again when a guard marks an expected delivery as Received.

- Maximum 5 files.

**Supported file formats:**

- PNG.

- JPG.

- JPEG.

- WEBP.

- PDF.

- DOC.

- DOCX.

**File size limits:**

| **Platform** | **File Size Limit**                       |
|--------------|-------------------------------------------|
| Mobile App   | 25 MB per file                            |
| Web Form     | Files above 5 MB are rejected by the form |
| Server       | Accepts files up to 25 MB                 |

### **4.7 Expected Time**

- Required only for Expected deliveries.

- Must be later than the current time in the company's timezone.

- Walk-in deliveries do not require an expected time.

### **4.8 Close Information**

When Site Management closes a delivery, the system stores:

- User who closed the delivery.

- Date and time of closing.

## **5. Delivery Statuses and Workflow**

### **5.1 Overview**

A delivery request moves forward only.

- Status cannot move backward.

- A delivery cannot be rejected.

- Once completed, no further action is allowed.

### **5.2 Available Statuses**

| **Status**         | **Description**                                                                                                      |
|--------------------|----------------------------------------------------------------------------------------------------------------------|
| Waiting for Guard  | Site Management created an expected delivery, but no guard has accepted it yet.                                      |
| Expected           | A guard has accepted the expected delivery and is waiting for the parcel. The reminder process starts at this stage. |
| Received           | The parcel has arrived at the site. A Walk-in delivery starts directly with this status.                             |
| Approved           | Site Management has approved the received delivery. This step is optional.                                           |
| Completed (Closed) | Site Management has closed the delivery. This is the final status.                                                   |

### **5.3 Expected Delivery Workflow**

Waiting for Guard → Expected → Received → Approved → Completed (Closed)

Site Management can skip the Approved step and close a delivery directly from Received.

### **5.4 Walk-in Delivery Workflow**

Received → Approved → Completed (Closed)

Site Management can also skip Approved and close directly from Received.

### **5.5 Final Status Rules**

Once a delivery reaches Completed (Closed):

- It cannot be reopened.

- It cannot be accepted again.

- It cannot be marked Received again.

- It cannot be approved again.

- It cannot be closed again.

## **6. Walk-in Delivery – Guard Reports an Arrived Parcel**

### **6.1 Creation Process**

The guard opens the Delivery menu in the mobile app and creates a Walk-in delivery.

The guard must:

1.  Select an active delivery type.

2.  Enter a comment.

3.  Upload at least one file.

### **6.2 After Creation**

- Status immediately becomes Received.

- The first history entry is Received, not Created.

- The reporting guard is stored against the delivery request.

- The site is taken from the guard's assigned site.

### **6.3 Notifications**

- Site Management of that site is notified that a guard has reported a received delivery.

- Other guards are not notified.

- Security Company, Company Role, and Site Supervisor are not notified automatically. They can view the request by opening the list.

### **6.4 Further Actions**

- The guard who reported the delivery cannot approve or close it.

- Site Management is responsible for approving and closing the delivery.

## **7. Expected Delivery – Site Management Requests a Guard to Watch for a Parcel**

### **7.1 Creation Process**

Site Management opens the Delivery menu from the web panel and creates an expected delivery.

Required information:

1.  Select an active delivery type.

2.  Enter a comment.

3.  Upload at least one file.

4.  Select a future expected date and time.

**Validation:**

- The expected time must be later than the current time in the company's timezone.

- A past date or time is rejected.

### **7.2 After Creation**

- Status starts as Waiting for Guard.

- No guard is assigned initially.

- The first history entry is Created.

### **7.3 Guard Notification Selection**

The system selects guards at that site in the following priority order:

**Priority 1: Guards Currently on Duty**

- Guards with today's schedule.

- The current time must fall within their shift.

**Priority 2: Guards Scheduled Today**

- If nobody is currently on duty, notify guards who have a schedule today.

**Priority 3: All Guards Assigned to the Site**

- If nobody is scheduled today, notify every guard assigned to that site.

**Important Rule:**

- If the selected guard list is empty, the delivery is not created.

- Site Management does not receive a notification for its own creation.

- The notification sent to guards states that Site Management is expecting a delivery and asks them to accept it.

## **8. Accept Expected Delivery**

### **8.1 Who Can Accept?**

Accept is a guard action available only in the mobile app.

Conditions:

- Delivery status must be Waiting for Guard.

- The guard must be assigned to the same site.

- Any eligible guard at that site can accept the request.

- The first guard to accept successfully gets assigned to the delivery.

### **8.2 After Accepting**

- Status changes to Expected.

- The accepting guard is stored against the request.

- A comment is optional.

- Another guard cannot accept the same delivery after it has been accepted.

- The status never returns to Waiting for Guard.

### **8.3 Notifications and Reminder**

- The accepting guard does not receive a notification for their own action.

- Site Management is notified that a guard has accepted the expected delivery.

- The 30-minute reminder timer starts from the acceptance time.

- The guard is not reminded immediately after accepting.

### **8.4 No Reject Option**

- There is no Reject action.

- A guard who does not want to handle the delivery simply does not accept it.

- The request remains in Waiting for Guard until an eligible guard accepts it.

The following users cannot accept a delivery on behalf of a guard:

- Security Company.

- Company Role.

- Site Management.

- Site Supervisor.

## **9. Mark Delivery as Received**

### **9.1 Who Can Mark Received?**

Only the guard assigned to the expected delivery can mark it as Received.

Conditions:

- Status must be Expected.

- The assigned guard must perform the action.

### **9.2 Required Information**

The guard must:

1.  Enter a comment.

2.  Upload at least one new file.

**Important:** Newly uploaded files replace the files previously stored on the delivery request.

### **9.3 After Marking Received**

- Status changes to Received.

- Reminder notifications stop.

- Site Management is notified that the guard has marked the delivery as received.

- The guard waits for Site Management to close the delivery.

### **9.4 Restrictions**

- Another guard at the same site cannot mark the delivery as Received.

- Site Management cannot mark it as Received.

- The assigned guard cannot approve or close it.

- The detail screen informs the guard that Site Management will close the delivery.

## **10. Approve Delivery**

### **10.1 Who Can Approve?**

Only Site Management can approve a delivery.

Conditions:

- Approval must be performed from the Site Management panel.

- The delivery must belong to that Site Management account's site.

- Current status must be Received.

### **10.2 Approval Process**

- A handling comment is required.

- Status changes to Approved.

- The assigned guard receives a notification.

- The notification message contains the handling comment.

### **10.3 Restrictions**

The following users cannot approve a delivery:

- Security Company.

- Company Role.

- Site Supervisor.

- Guard.

- Admin.

- Sub Admin.

### **10.4 Approval Is Optional**

- Site Management can close a Received delivery without approving it first.

- If Site Management approves the delivery, the only remaining action is Close.

- There is no Reject option.

- Site Management cannot send the delivery back to Waiting for Guard or Expected.

## **11. Close Delivery**

### **11.1 Who Can Close?**

Only Site Management can close a delivery from its own site's Delivery screen.

### **11.2 Conditions**

The delivery status must be either:

- Received.

- Approved.

Waiting for Guard and Expected deliveries cannot be closed.

### **11.3 Close Process**

- A comment is optional.

- Status changes to Completed.

- The screen displays the status as Closed.

- The system stores who closed the delivery and the closing date and time.

- The assigned guard receives a notification.

If no comment is entered, the notification message states:

"The delivery has been completed."

### **11.4 After Closing**

- The delivery becomes read-only.

- No further action is available.

- Security Company and Site Supervisor can still open the request and view its history.

## **12. Passing an Expected Delivery to Another Guard**

### **12.1 Overview**

The server supports transferring an Expected delivery from one guard to another guard at the same site.

### **12.2 Conditions**

The transfer is allowed only when:

- Current status is Expected.

- The currently assigned guard's shift for today has ended.

- The new guard is active.

- The new guard belongs to the same company.

- The new guard is assigned to the same site.

- The new guard is not the currently assigned guard.

Additional rules:

- A guard who is still within their shift cannot transfer the delivery.

- A guard without a schedule row today cannot transfer it.

- A comment is optional.

### **12.3 After Transfer**

- Status remains Expected.

- The new guard is stored against the request.

- Only the newly assigned guard can mark the delivery as Received.

- The new guard receives a notification asking them to mark the delivery as Received when the parcel arrives.

- The 30-minute reminder timer starts again for the new guard.

- The history records the action as Assigned.

## **13. Notifications**

### **13.1 General Notification Rules**

- The person performing an action does not receive a notification for their own action.

- Security Company, Company Role, Site Supervisor, Admin, and Sub Admin do not receive automatic notifications for delivery actions.

- These users can view delivery requests by opening the list.

- Opening a delivery notification takes the user directly to that delivery.

### **13.2 Notification Details**

| **Event**                          | **Who Receives Notification?** | **Notification Title** |
|------------------------------------|--------------------------------|------------------------|
| Expected delivery created          | Selected guards at the site    | Expected delivery      |
| Delivery accepted                  | Site Management                | Delivery accepted      |
| Walk-in delivery created           | Site Management                | Delivery received      |
| Expected delivery marked Received  | Site Management                | Delivery received      |
| Delivery approved                  | Assigned guard                 | Delivery approved      |
| Delivery closed                    | Assigned guard                 | Delivery completed     |
| Delivery assigned to another guard | Newly assigned guard           | Delivery assigned      |
| Reminder                           | Guard assigned to the request  | Delivery reminder      |

### **13.3 Notification Messages**

- Expected delivery creation: Informs guards that Site Management is expecting a delivery and asks them to accept it.

- Accepted: Informs Site Management that a guard accepted the expected delivery.

- Received: Informs Site Management that the delivery has been received.

- Approved: Uses the handling comment entered by Site Management.

- Closed: Informs the assigned guard that the delivery has been completed.

- Assigned: Informs the new guard that the delivery has been assigned to them and asks them to mark it Received when the parcel arrives.

- Reminder: Informs the assigned guard that a delivery is still expected and asks them to mark it Received when the parcel arrives.

## **14. Delivery Reminders**

### **14.1 Reminder Job**

A background job runs every 30 minutes.

It checks deliveries that meet all the following conditions:

- Status is Expected.

- A guard is assigned.

- The last reminder was sent at least 30 minutes ago.

### **14.2 First Reminder**

- The first reminder is sent 30 minutes after the guard accepts the expected delivery.

- The reminder timer restarts when the delivery is transferred to another guard.

### **14.3 Reminder Conditions**

If the assigned guard is currently on shift, or has no schedule row today:

- A reminder is sent.

- A Reminded entry is added to the delivery history.

- The reminder is recorded as sent for the site.

- The reminder count increases by one.

- Delivery status remains Expected.

The reminder message states that a delivery is still expected and asks the guard to mark it Received when the parcel arrives.

### **14.4 When Reminders Are Skipped**

If the guard was scheduled today but their shift has already ended:

- The reminder is skipped.

- The delivery remains in Expected status.

### **14.5 When Reminders Stop**

Reminders stop when the delivery is marked Received.

No reminders are sent for:

- Waiting for Guard.

- Received.

- Approved.

- Closed.

## **15. What Each Panel Can See and Do**

### **15.1 Common List Behaviour**

- Deliveries are displayed newest first.

- The list supports filtering by:

  - Status.

  - Delivery type.

  - Comment search.

  - Start date and end date.

- Date filtering uses the date the request was created, based on the company's timezone.

- Security Company, Company Role, and Site Supervisor can also filter by site.

- Site Management and Guard see only their own site, so they do not have a site filter.

- Anyone who can access the list can open a delivery and view its history and files.

- Excel and PDF export are not available.

### **15.2 Company Panel**

**Access:**

- Web: Delivery menu and Delivery Types menu.

- Mobile App: Same two entries under Delivery.

**Users:**

- Security Company.

- Company Role.

**Available actions:**

- View the company's delivery list.

- View delivery details, history, and files.

- Manage delivery types.

**Restrictions:**

Company users cannot:

- Create a delivery.

- Accept a delivery.

- Mark a delivery as Received.

- Approve a delivery.

- Close a delivery.

The detail screen displays the request as view-only.

### **15.3 Site Management Panel**

**Access:**

- Web panel → Delivery.

**Available actions:**

- View deliveries belonging to its own site.

- Create an Expected delivery.

- Approve a Received delivery.

- Close a Received or Approved delivery.

**Restrictions:**

Site Management cannot:

- Accept a delivery.

- Mark a delivery as Received.

- Manage Delivery Types.

There is no Delivery Types page in the Site Management panel.

### **15.4 Site Supervisor**

**Access:**

- Mobile App → Delivery.

- The small web menu does not include Delivery.

**List visibility:**

- Deliveries belonging to the sites assigned to that supervisor.

**Available actions:**

- View delivery requests.

- Open delivery details and history.

- Use the site filter.

**Restrictions:**

Site Supervisor cannot:

- Create a delivery.

- Accept a delivery.

- Mark a delivery as Received.

- Approve a delivery.

- Close a delivery.

The detail screen remains view-only until the delivery is closed.

### **15.5 Guard**

**Access:**

- Mobile App → Delivery.

**List visibility:**

- Deliveries belonging to the guard's assigned site.

**Available actions:**

- Create a Walk-in delivery.

- Accept an Expected delivery that is Waiting for Guard.

- Mark an Expected delivery as Received when assigned to that request.

**Restrictions:**

Guard cannot:

- Approve a delivery.

- Close a delivery.

After the delivery reaches Received or Approved, the detail screen informs the guard that Site Management will close it.

### **15.6 Admin Panel**

- No Delivery menu is available.

- Admin and Sub Admin cannot open the delivery list.

- They cannot manage delivery requests or delivery types.

## **16. Delivery History**

### **16.1 Overview**

Every delivery action is stored in the history.

The history timeline contains the following entries:

1.  Created.

2.  Accepted.

3.  Reminded.

4.  Received.

5.  Approved.

6.  Closed.

7.  Assigned.

### **16.2 Information Stored in Each History Entry**

Each history entry stores:

- User who performed the action.

- User type.

- Comment.

- Files uploaded during that step.

- Date and time of the action.

### **16.3 History Display**

- The delivery detail screen displays the complete timeline.

- Files attached to each history step can be opened.

### **16.4 First History Entry**

**Walk-in Delivery:**

The first history entry is Received.

**Expected Delivery:**

The history follows this sequence:

Created → Accepted → Received

Additional entries are added when reminders, approval, closing, or reassignment occur.

## **17. When a Guard Is Deleted**

### **17.1 Delivery Record Behaviour**

Deleting a guard does not change the delivery request.

- The delivery remains assigned to that guard.

- Its existing status remains unchanged.

- Completed deliveries remain available as historical records.

- Open deliveries also remain unchanged.

### **17.2 If the Assigned Guard Is Deleted While Status Is Expected**

If the assigned guard is deleted while the delivery is still in Expected status:

- No other guard can mark the delivery as Received.

- Site Management cannot approve or close the delivery.

- Approval and closing are available only after the delivery reaches Received.

### **17.3 If the Delivery Is Already Received or Approved**

If the delivery has already reached Received or Approved:

- Site Management of that site can still approve or close it.

- Deleting the assigned guard does not prevent these actions.

## **18. Key Business Rules Summary**

| **Area**                     | **Business Rule**                                                                            |
|------------------------------|----------------------------------------------------------------------------------------------|
| Delivery creation            | Only Guard and Site Management can create deliveries.                                        |
| Walk-in delivery             | Created by a guard when a parcel has already arrived at the site.                            |
| Expected delivery            | Created by Site Management for a future delivery.                                            |
| Delivery Types               | Managed by Security Company and Company Role.                                                |
| Delivery Type deletion       | Delivery types cannot be deleted; they can only be activated or deactivated.                 |
| Expected delivery acceptance | Any eligible guard at the site can accept; the first acceptance wins.                        |
| Received action              | Only the guard assigned to an Expected delivery can mark it Received.                        |
| Approval                     | Only Site Management can approve a Received delivery.                                        |
| Closing                      | Only Site Management can close a Received or Approved delivery.                              |
| Rejection                    | No Reject action exists at any stage.                                                        |
| Approval step                | Optional; Site Management can close directly from Received.                                  |
| Reminder                     | Runs every 30 minutes for eligible Expected deliveries.                                      |
| Reassignment                 | Supported by the server when the assigned guard's shift has ended.                           |
| Payroll                      | Delivery actions have no payroll impact.                                                     |
| Completed delivery           | Remains in the list and cannot be reopened or changed.                                       |
| Guard deletion               | Does not delete or change the delivery request.                                              |
| History                      | Every delivery action is stored with user details, user type, comment, files, and timestamp. |
| Export                       | Excel and PDF export are not available.                                                      |

# **SELFIE REMINDER – REQUIREMENTS & WORKFLOW**

## **1. Overview**

A Selfie Reminder asks a guard who is already checked in to submit a photo during their shift.

The company can configure:

- How many automatic reminders are sent during a shift.

- How long the guard has to respond to a reminder.

- How long a Site Supervisor has to review a missed request before it is escalated to the company.

- How long to wait before another manual reminder can be sent to the same guard.

A site can override the company-level settings and use its own configuration.

The selfie request is stored once and shared across the Company, Site Management, and Site Supervisor panels. Each user can access the same request according to their assigned permissions.

**Request outcomes:**

- A matching photo submitted on time closes the request automatically.

- A missed request or a reason submitted without a photo goes through the review process.

- The company makes the final decision to approve the attendance or apply Absent, Half Day, or Penalty.

**Important:**

- Selfie reminders are disabled by default.

## **2. Selfie Reminder Settings**

### **2.1 Settings Access**

The settings screen is available under:

**Settings → Selfie Reminder Settings**

Permissions:

- **Security Company:** Can view and update the settings.

- **Company Role:** Can view the settings when their role includes the Selfie Reminder View permission. They can update them when their role also includes the Update permission.

### **2.2 Settings Structure**

The settings screen contains two sections:

1.  **Company Default Settings:** Applied to all sites that do not have their own override.

2.  **Site Override Settings:** Replace the company default values for a specific site.

Rules:

- A site without an override uses the company default settings.

- Removing an override restores the company default settings for that site.

- Removing all overrides restores the company default settings for all affected sites.

- A site can have different settings without affecting other sites.

### **2.3 Company Default Settings**

**Enable Selfie Reminders**

- Default: OFF.

- When disabled, the four configuration fields below remain hidden.

- No automatic reminders are created for sites without an override.

- A site override can independently enable reminders even when the company default is OFF.

When this switch is enabled, all four configuration values are required.

**A. Reminder Count**

Defines how many automatic reminders are scheduled during one shift after check-in.

- Minimum: 1

- Maximum: 20

- If no value has ever been saved, the default count is 0.

- A count of 0 means no automatic reminders are scheduled.

**B. Action Timeout (Minutes)**

Defines how long the guard has to respond after receiving a reminder.

- Minimum: 3 minutes

- Maximum: 120 minutes

- Default: 15 minutes, if no value has ever been saved.

After the timeout:

- A photo is no longer accepted.

- The request becomes Missed.

**C. Site Supervisor Review Timeout (Minutes)**

Defines how long a Site Supervisor has to accept or reject a missed request before it is escalated to the company.

- Minimum: 1 minute

- Maximum: 120 minutes

- Default: 15 minutes, if no value has ever been saved.

**D. Resend Wait (Minutes)**

Defines how long the company or Site Supervisor must wait before manually sending another reminder to the same guard.

- Minimum: 1 minute

- Maximum: 1440 minutes (24 hours)

- Default: 30 minutes, if no value has ever been saved.

This waiting period applies only to manual reminders. It does not apply to automatic reminders scheduled at check-in.

### **2.4 Site Override Settings**

Each override belongs to one site.

The site can independently enable or disable selfie reminders. When enabled, the site must enter the same four configuration values:

1.  Reminder Count

2.  Action Timeout

3.  Site Supervisor Review Timeout

4.  Resend Wait

Rules:

- A site-specific value replaces the corresponding company default value for that site only.

- Other sites remain unchanged.

- A site can enable reminders even when the company default is OFF.

- A site can disable reminders even when the company default is ON.

- If a site is disabled, no automatic reminders are created for that site.

**Configuration Snapshot Rules**

- The settings in force when a reminder is created are copied into that request.

- Editing settings later does not change an already-created request.

- The review timeout is read again when a missed request is routed for review.

## **3. When a Selfie Reminder Is Created**

A selfie request can be created in two ways:

1.  Automatic reminder at check-in.

2.  Manual reminder using Send Request.

Both methods require the guard to:

- Be checked in.

- Be assigned to a schedule.

- Be at a site.

- Still be within the shift.

Additional rules:

- Site Supervisors do not receive these reminders.

- Overnight shifts do not receive automatic reminders.

- A shift whose end time is not later on the same day is skipped.

### **3.1 Automatic Reminder at Check-In**

When selfie reminders are enabled for the site and the Reminder Count is at least 1, check-in schedules the configured number of reminders across the remaining shift.

**Scheduling Window**

- Starts 5 minutes after check-in or 5 minutes after the shift start, whichever is later.

- Ends 5 minutes before the shift end.

- Reminder times are selected randomly and spread across the available window.

- At least 10 minutes must separate two reminders.

**Scheduling Rules**

- If the available window is too short for the full reminder count, fewer reminders are scheduled.

- If the scheduling window has already closed, no reminders are scheduled.

- A second check-in for the same attendance record does not create another set of reminders.

- The Sent By field displays **System (Scheduled)**.

### **3.2 Manual Reminder Using Send Request**

The Send Request option allows authorized users to send a reminder manually.

**Who Can Send?**

- Security Company: Can send reminders.

- Company Role: Can send when their role includes the Selfie Request Send permission.

- Site Supervisor: Can send reminders to guards at sites assigned to them.

- Site Management: Cannot send reminders.

When a manual request is sent:

- The guard is notified immediately.

- The action-timeout clock starts immediately.

- The Sent By field displays the name of the person who sent the request.

**Send Request Target Options**

A request can be sent to:

- One employee.

- Multiple employees.

- One employee group.

- Multiple employee groups.

- One site.

- Multiple sites.

**Eligible Employees**

Only guards who are currently checked in and whose shifts have not ended are included.

The following guards are skipped:

- Guards who are checked out.

- Guards whose shifts have already ended.

If nobody in the selected target is currently checked in, the request is refused.

### **3.3 Manual Resend Wait Validation**

The Resend Wait setting applies to manual reminders.

A guard is skipped if they already have either of the following within the configured waiting period:

- A sent request.

- A reason waiting for review.

**Validation Rules**

- Sending to one guard while they are within the waiting period is refused.

- Sending to a group or site skips guards who are still within the waiting period and sends requests to the remaining eligible guards.

- If every selected guard is within the waiting period, the request is refused.

### **3.4 Automatic Reminder Background Job**

The background job checks every minute for automatic reminders whose scheduled time has arrived.

Before sending, it verifies that:

- The guard is still checked in.

- The shift has not ended.

If the guard has checked out or the shift has ended:

- The unsent reminder is dropped.

- It is not displayed in the Selfie Request list.

If the guard is still eligible:

- The reminder is sent.

- The guard is notified to upload a selfie within the configured Action Timeout.

- The request status becomes **Sent**.

## **4. Guard Selfie Submission**

### **4.1 Who Can Respond?**

Only the guard assigned to the request can respond.

The response must be submitted:

- Through the mobile application.

- While the request status is Sent.

- Before the Action Timeout expires.

A request that has not yet been sent cannot be answered.

A response is refused if:

- The Action Timeout has expired.

- The shift has ended.

- The request is no longer in Sent status.

If no valid photo is submitted before the timeout or shift end, the request becomes Missed.

### **4.2 Submission Requirements**

The guard must submit at least one of the following:

- Photo.

- Reason.

- Both photo and reason.

If a reason is submitted without a photo, it must contain at least 5 characters.

### **4.3 Photo Submitted on Time**

When the guard submits a photo:

- The photo must match the guard's profile photo.

- The map location is mandatory.

- The location must be within the site's configured radius.

- The radius is configured in kilometers.

**Location Validation**

If the site does not have a configured map point or radius, the photo is refused.

**Successful Submission**

When the photo matches the profile and the location is within the site radius:

- The request is closed.

- The status becomes **On Time**.

- The Site Supervisor step is stored as Approved.

- The Company step is stored as Approved.

- No further review is required.

- No penalty is applied.

The guard may also submit a reason along with the photo. The reason is stored but does not open a review process.

### **4.4 Reason Submitted Without a Photo**

A guard can submit a reason without a photo, but only before the Action Timeout expires.

In this case:

- The reason is stored.

- The request goes to the review process.

- The request does not count as On Time.

- Site Supervisors are notified.

- If the site has no supervisor, the company is notified immediately.

### **4.5 No Answer**

A request becomes Missed when:

- The Action Timeout expires without a photo.

- The shift ends while the request is still Sent and no photo has been submitted.

The same review process starts.

A late photo is not accepted.

## **5. Selfie Request List**

### **5.1 Menu and List Features**

The Company panel contains the following menu:

**Attendance → Selfie Request**

The list supports:

- Search.

- Site filter.

- Date range filter.

- Excel export.

- PDF export.

Excel and PDF exports must use the same filters applied to the list.

### **5.2 List Information**

Each row displays:

- Employee.

- Site.

- Sent By.

- Selfie photo or submitted reason.

- Request status.

- Site Supervisor step.

- Company step.

- Available actions.

### **5.3 Request Statuses**

**A. Sent**

- The reminder has been delivered.

- The guard can still submit a response.

- No accept or reject decision has been made.

**B. On Time**

- A matching photo was received before the timeout.

- The request is automatically closed.

- No review is required.

**C. Missed**

A request becomes Missed when:

- The Action Timeout expires without a photo.

- The shift ends without a photo.

- The guard submits a reason without a photo.

These requests wait for a decision.

The Site Supervisor step can have the following statuses:

- Pending.

- Escalated.

- Approved.

- Rejected.

The Company step remains Pending until the company makes its decision.

**D. Resolved**

- The company has accepted or rejected the missed request.

- The review is closed.

- On-time requests are not displayed under Resolved; they remain under On Time.

### **5.4 Escalated Status**

The Site Supervisor step becomes Escalated when:

- The site has no assigned supervisor.

- The supervisor does not act before the review timeout.

The note displayed under this status is:

**Escalated to company**

After escalation:

- The company can accept or reject the request.

- The company is notified.

- The Site Supervisor can no longer take action on that request.

## **6. Missed Selfie Review Workflow**

A missed selfie request has two review steps:

1.  Site Supervisor review.

2.  Company review.

The Site Supervisor's decision is only a recommendation. It does not directly change attendance or salary.

The company makes the final decision.

**Important:** A reason containing at least 5 characters is mandatory for both Accept and Reject actions.

### **6.1 Missed Request – Site Has a Supervisor**

When a request becomes Missed and the site has an assigned supervisor:

- Site Supervisor step: Pending.

- Company step: Pending.

- The assigned Site Supervisor can accept or reject the request.

- The company cannot normally act until the site step is completed.

**Exception:** If the guard submitted a reason without a photo, the company can make a decision without waiting for the Site Supervisor.

The supervisors are notified either way.

The Site Supervisor review timeout determines how long the site step remains pending.

### **6.2 Missed Request – Site Has No Supervisor**

When the site has no assigned supervisor:

- The Site Supervisor step starts as Escalated.

- The company is the only reviewer.

- The company is notified immediately.

### **6.3 Site Supervisor Accepts**

When the Site Supervisor accepts a missed request:

- The Site Supervisor step becomes Approved.

- Attendance is not changed.

- Salary is not changed.

- The company is asked to confirm the request.

- The Company step remains Pending.

- The request remains under Missed until the company makes its final decision.

### **6.4 Site Supervisor Rejects**

When the Site Supervisor rejects a missed request:

- The supervisor must select one of the three available actions.

- A reason is mandatory.

- The selected action is stored as a recommendation.

- The action is not applied to attendance or salary.

- The company is notified.

The company can choose a different action when making its final decision.

### **6.5 Site Supervisor Does Not Act Before the Timeout**

If the Site Supervisor does not act within the configured review timeout:

- The Site Supervisor step becomes Escalated.

- The supervisor can no longer act on the request.

- The company is notified.

- The review timeout used is the Site Supervisor Review Timeout currently in force for that site.

### **6.6 Company Accepts**

When the company accepts the missed request:

- The request status becomes Resolved.

- The day is treated as Present.

- If an earlier selfie rejection had already marked that day, the mark is cleared.

- No penalty is applied from this acceptance.

### **6.7 Company Rejects**

When the company rejects the missed request:

- The request status becomes Resolved.

- The company must select one of the three available actions.

- The company's selected action replaces the Site Supervisor's recommendation.

- The company's action also replaces any earlier final action already applied to that day.

A company rejection is not allowed if the salary month has already been released.

### **6.8 Review Restrictions**

- Site Management cannot accept or reject a missed request.

- Guards cannot review their own missed requests.

- Company Role require the Selfie Request List permission to review.

- The Security Company can always review.

## **7. The Three Available Actions**

When the company rejects a missed selfie request, it must select one of the following actions.

These are the same three choices used for late check-in and early checkout.

Only the company's final rejection applies the action to attendance and salary. A Site Supervisor's selection remains a recommendation.

### **7.1 Absent**

- The attendance day becomes Absent.

- No additional money amount is deducted on top of the absent day.

### **7.2 Half Day**

- The attendance day becomes Half Day.

- Half of that day's wage is deducted from the open salary.

### **7.3 Penalty**

The company reviewer must:

- Select one active penalty option from the company penalty catalog.

- Enter a penalty amount greater than zero.

Validation:

- The amount must be greater than zero.

- The amount cannot exceed the salary limit for that period.

After confirmation:

- The penalty amount is deducted from the open salary.

- A penalty case is created.

- The penalty case is stored as already approved.

- The penalty source is recorded as this missed selfie.

- The penalty appears in the existing Penalties list.

There is no separate type of penalty list for selfie reminders.

## **8. Only the Latest Action Applies**

A day can have only one final action applied at a time.

That action is the only one that changes attendance and the open salary.

A final action may originate from:

- Selfie review.

- Late check-in.

- Early checkout.

- Manual attendance correction.

### **8.1 Replacing an Earlier Action**

If a later action is accepted for the same employee on the same day:

- The earlier action is removed.

- The earlier amount is removed from the open salary.

- The attendance day is updated to reflect only the later action.

- The earlier request remains in history.

- The earlier request is marked as Replaced.

- The replaced action no longer applies.

- The replaced action cannot be revoked.

Only the action that currently owns the attendance day can be revoked.

### **8.2 Newer Action Already Exists**

A company rejection is refused if a newer final action has already been applied to that day.

The newer action remains unchanged.

## **9. Revoking an Applied Action**

After the company rejects a missed request, the company can revoke the applied action if:

- The action still owns the attendance day.

- The salary for that month has not been released.

### **9.1 Who Can Revoke?**

- **Security Company:** Can always revoke.

- **Company Role:** Must have the Penalty Review permission.

- **Site Supervisor:** Cannot revoke.

- **Site Management:** Cannot revoke.

- **Guard:** Cannot revoke.

A reason is mandatory.

### **9.2 Actions Covered by Revoke**

Revoke applies to:

- Absent.

- Half Day.

- Penalty.

The following are not revoked through these options:

- On-time photo.

- Company acceptance.

### **9.3 Revoke Options**

The screen provides two options.

**Option A: No Penalty**

Screen label:

**Approve this attendance**

When selected:

- The current Absent mark, Half Day mark, or Penalty amount is removed.

- Any money deducted by that action is removed from the open salary.

- A penalty case created from this selfie is marked as Revoked.

- The attendance day is treated as approved.

**Option B: Previous Penalty**

Screen label:

**Keep previous action for this attendance record**

When selected:

- The current action is removed, including its financial impact.

- The previous action is restored to the attendance day.

- The previous action's financial impact is restored to the open salary.

Restoration rules:

- If the previous action was Penalty, the previous penalty amount is applied again.

- If the previous action was Half Day, the Half Day mark is applied again.

- If the previous action was Absent, the Absent mark is applied again.

- If there was no previous action, the day is left without this penalty.

## **10. Panel-Wise Access and Permissions**

### **10.1 Company Panel**

The Company panel provides:

- Selfie Reminder Settings.

- Selfie Request list.

- Review and decision actions.

- Revoke functionality, based on permissions.

**Security Company**

- Can always access Selfie Reminder Settings.

- Can update settings.

- Can always access the Selfie Request list.

- Can send reminders.

- Can make the final accept or reject decision.

- Can revoke the action that currently owns the attendance day.

**Company Role**

Access depends on assigned role permissions:

- Selfie Reminder View permission: View settings.

- Selfie Reminder Update permission: Update settings.

- Selfie Request List permission: View and review requests.

- Selfie Request Send permission: Send manual reminders.

- Penalty Review permission: Revoke an applied action.

Additional functionality:

- The list displays requests belonging to that company only.

- The company makes the final decision on missed requests.

- The company can revoke the action that currently owns the attendance day.

- The dashboard can display the count of missed selfies still waiting for a decision.

### **10.2 Site Management Panel**

Site Management can:

- Open the Selfie Request list for its site.

- Export the list.

Site Management cannot:

- Change selfie reminder settings.

- Send reminders.

- Accept missed requests.

- Reject missed requests.

- Revoke applied actions.

### **10.3 Site Supervisor**

A Site Supervisor can:

- Send a reminder to a guard who is checked in at a site assigned to them.

- Open the Selfie Request list for their assigned sites.

- Accept a missed request while the Site Supervisor step is Pending.

- Reject a missed request while the Site Supervisor step is Pending.

A Site Supervisor cannot:

- Change selfie reminder settings.

- Make the final company decision.

- Revoke an applied action.

**Important:** A Site Supervisor's own check-in does not create selfie reminders.

### **10.4 Guard**

The Guard interacts with selfie reminders through the mobile application.

The Guard can:

- Receive selfie reminders after check-in.

- Submit a photo before the timeout.

- Submit a reason before the timeout.

The Guard cannot:

- Send reminders to other employees.

- Review missed requests.

- Accept or reject a missed request.

### **10.5 Admin Panel**

The Admin panel does not manage or run selfie reminders.

## **11. Important Distinction: Attendance Check-In Photo vs. Selfie Reminder**

The attendance check-in photo and the mid-shift selfie reminder photo serve different purposes.

**Attendance Check-In Photo**

- Submitted during attendance check-in.

- Used to verify the attendance punch.

- Belongs to the attendance check-in process.

**Selfie Reminder Photo**

- Requested after the guard has already checked in.

- Submitted during the shift.

- Used as a mid-shift verification.

- Belongs to the Selfie Reminder process.

These two photos are separate and must not be treated as the same attendance record or process.

## **12. Summary of Key Business Rules**

| **Area**             | **Business Rule**                                                          |
|----------------------|----------------------------------------------------------------------------|
| Default setting      | Selfie reminders are OFF by default.                                       |
| Site override        | Each site can use its own reminder configuration.                          |
| Automatic reminders  | Scheduled after check-in for eligible guards.                              |
| Manual reminders     | Sent by authorized company users or assigned Site Supervisors.             |
| Eligible employee    | Only a guard who is checked in and whose shift has not ended.              |
| Supervisor reminders | Site Supervisors do not receive these reminders.                           |
| Overnight shifts     | Automatic reminders are not created for overnight shifts.                  |
| Guard response       | Only the assigned guard can respond through the mobile app.                |
| Photo validation     | Profile photo must match and location must be within the site radius.      |
| Reason only          | Allowed before timeout; minimum 5 characters; goes to review.              |
| No response          | Request becomes Missed after timeout or shift end without a photo.         |
| Review process       | Site Supervisor recommendation followed by company decision.               |
| No site supervisor   | Request is escalated directly to the company.                              |
| Final decision       | Only the company makes the final attendance and salary decision.           |
| Available actions    | Absent, Half Day, or Penalty.                                              |
| Latest action        | Only the latest final action applies to the attendance day.                |
| Revoke               | Allowed only while the action owns the day and salary is not released.     |
| Attendance photo     | Check-in photo and mid-shift selfie reminder photo are separate processes. |

# **PEER VERIFICATION – REQUIREMENTS & WORKFLOW**

## **1. Overview**

Peer Verification allows other guards who are already checked in at the same site to confirm that a colleague is physically present at that site.

The process works as follows:

1.  An authorized person starts a Peer Verification check and selects the employee to be verified.

2.  The person assigns one or more colleagues who are currently checked in at the same site.

3.  A selected colleague receives a notification and must submit proof through the mobile application.

4.  The colleague submits a live photo of the employee or a note if a photo cannot be taken.

5.  The phone's location must be within the site's allowed radius.

6.  The first accepted proof marks the employee as **Peer Verified**.

The check is stored once and shared across the Company, Site Management, and Site Supervisor panels. Each panel can access records according to its permitted sites and permissions.

A guard can see only the checks assigned to them as a colleague.

**Peer Verification Statuses:**

- Pending

- Peer Verified

- Failed

- Closed

**Important:**

- Peer Verification does not affect payroll or salary.

- Closing a check does not delete it.

- Closed records remain in the list with their photo, submitted note, and review note.

## **2. Who Can Start a Peer Verification Check?**

### **2.1 Company**

- The Security Company can start a check from the web Peer Verification screen and the mobile application.

- Company Role can start a check only when their role includes the **Assign Peer Verification** permission.

- On the mobile application, the company can also start a check directly from an employee in the employee list.

### **2.2 Site Supervisor**

- A Site Supervisor can start a check from the mobile application.

- The check can be created only for a site assigned to that supervisor.

- The small web menu does not include Peer Verification.

- The Peer Verification page can still be opened on the web, and the same assignment rules apply.

### **2.3 Users Who Cannot Start a Check**

The following users cannot start a Peer Verification check:

- Site Management.

- Admin.

- Sub Admin.

- Guard.

A Guard can only submit proof when they have been selected as a colleague.

Site Management can view the Peer Verification list for its site but cannot assign a check.

### **2.4 Assignment Form**

The assignment form contains the following fields:

1.  Site

2.  Employee to be verified

3.  One or more colleagues

4.  Deadline

**Deadline Validation:**

- Minimum: 5 minutes.

- Maximum: 240 minutes.

- Default: 30 minutes.

- If the deadline is left blank, 30 minutes is used.

- The form displays 30 minutes by default.

## **3. Employee and Colleague Eligibility**

### **3.1 Employee to Be Verified**

The employee must meet all the following conditions:

- Must be an active Guard.

- Must be checked in at the time of assignment.

- Must not have checked out.

- The open attendance punch must belong to a schedule that is currently running at the selected site.

- The attendance day must be today according to the company's attendance timezone.

### **3.2 Eligibility Validation Rules**

**A. Employee Not Checked In**

- The check cannot be assigned.

- The site employee list offers only guards who are currently checked in at that site.

**B. Wrong Site**

- The employee's open attendance punch must belong to the selected site.

- A Site Supervisor can select only a site assigned to them.

**C. Approved Leave or Week Off**

- An employee with approved leave for today cannot be selected, even if an attendance punch is open.

- An employee who has a week off today cannot be selected, even if an attendance punch is open.

- The same restrictions apply to colleagues.

**D. Existing Pending Check**

Only one open Peer Verification check is allowed for a guard on the current check-in.

A second check is refused until the first check becomes one of the following:

- Peer Verified.

- Failed.

- Closed.

### **3.3 Colleague Eligibility**

A colleague must:

- Be another active Guard.

- Be checked in at the same site.

- Be assigned to a schedule that covers the current time.

- Not be the employee being verified.

**Selection Rules:**

- At least one colleague is required.

- A maximum of 20 colleagues can be selected.

- The employee being verified cannot be selected as their own colleague.

- If the selected colleagues cannot be notified, the check is not saved.

## **4. Information Stored in a Peer Verification Check**

Each Peer Verification record stores the following information.

### **4.1 People Information**

- Employee being verified.

- Colleagues selected for verification.

- Colleague who submitted the proof.

- Person who assigned the check.

**Colleague Display Rules:**

- Before submission, the list displays all colleagues who were asked to complete the verification.

- After submission, the list displays the colleague who submitted the proof.

### **4.2 Site and Attendance Information**

- Company.

- Site.

- Shift.

- Open attendance record.

- Daily attendance row associated with the check-in day.

### **4.3 Proof Information**

- Submitted photo, if available.

- Optional submitted note, up to 500 characters.

- Phone's map location.

- Date and time when the proof was submitted.

### **4.4 Result Information**

- Current status.

- Verification deadline.

- Failure reason, if the check failed.

- Person who closed the check, if applicable.

- Date and time when the check was closed.

- Optional review note, up to 500 characters.

## **5. How a Colleague Submits Proof**

### **5.1 Who Can Submit?**

Only a Guard who has been selected as a colleague for that particular check can submit proof.

The submission is allowed only when:

- The check is still in Pending status.

- The Guard is using the mobile application.

- The deadline has not passed.

### **5.2 Mobile Application Screen**

The screen displays:

- Employee name.

- Site name.

- Verification deadline.

The selected colleague is asked to submit a live photo of the employee being verified.

**Important:** The camera must be used at that moment. A photo selected from the mobile gallery is not accepted.

### **5.3 Photo or Note Requirement**

The colleague must submit at least one of the following:

- Live photo.

- Note explaining why a photo cannot be taken.

Rules:

- A photo or note is mandatory.

- A note is allowed only when the photo cannot be taken.

- The note can contain up to 500 characters.

- Phone location is mandatory for both photo and note submissions.

### **5.4 Site Location Validation**

The phone's location must be within the site's allowed radius.

The following site configuration must already exist:

- Site map point.

- Allowed radius.

If either the map point or allowed radius is missing:

- Submission is refused.

- The check remains Pending.

### **5.5 First Accepted Proof Wins**

The first proof that satisfies all the following conditions completes the verification:

- Submitted before the deadline.

- Submitted from within the site's allowed radius.

- Employee is still checked in.

After the first accepted proof:

- The check status becomes **Peer Verified**.

- Other selected colleagues can no longer submit proof for that check.

## **6. When a Peer Verification Check Fails**

A failed check retains any proof that was submitted before the failure.

The list displays the failure reason under the Failed status.

A failed check can be:

- Closed.

- Assigned again.

A failed check does not automatically result in a salary deduction.

### **6.1 Deadline Passed Without Accepted Proof**

- The deadline is calculated from the time the check is assigned.

- A background job checks overdue Pending records every 10 minutes.

- Pending checks that have passed their deadline are marked Failed.

The same failure result is applied immediately when:

- Someone opens the Peer Verification list.

- A colleague attempts to submit proof after the deadline.

### **6.2 Photo Taken Outside the Site**

If the distance between the phone and the site is greater than the site's allowed radius:

- The check becomes Failed.

- The submitted photo or note is retained.

- The failure reason is displayed in the list.

### **6.3 Employee Already Checked Out**

If the employee's open attendance punch is no longer open:

- The check becomes Failed.

- The submitted photo or note is retained.

- The failure reason is displayed in the list.

## **7. Notifications**

All Peer Verification notifications are sent as in-app notifications.

Opening a notification redirects the user to the Peer Verification screen.

### **7.1 Users Who Do Not Receive Notifications**

The following users are not notified:

- Employee being verified.

- Site Management.

- Admin.

- Sub Admin.

### **7.2 Assignment Notification**

When a check is assigned:

- Every selected colleague receives a notification.

- The notification asks them to take a live photo of the employee within the specified deadline.

- The person who assigned the check does not receive a notification about their own assignment.

### **7.3 Peer Verified Notification**

When a check becomes Peer Verified, notifications are sent to:

- Security Company.

- Every active Company Role user whose role includes the **Peer Verification List** permission.

- Site Supervisors assigned to that site.

The notification identifies:

- Employee being verified.

- Colleague who submitted the proof.

### **7.4 Failed Notification**

When a check becomes Failed, the same users who receive the Peer Verified notification are notified.

The notification depends on the failure reason:

**Photo Taken Outside the Site**

- The notification asks the recipients to review the photo and status.

**Employee Already Checked Out**

- The notification asks the recipients to review the photo and status.

**Deadline Passed**

- The notification states that the deadline has passed.

- The person who assigned the check is also notified.

### **7.5 Closing and Reassignment Notifications**

**Closing a Check:**

- Closing a check does not send a notification.

**Assigning Again:**

- Newly selected colleagues receive notifications.

- If the newly selected colleagues cannot be notified, the failed check is restored to its previous state.

## **8. Close and Assign Again**

### **8.1 Close a Check**

The Close action is available only for:

- Pending checks.

- Failed checks.

The following restrictions apply:

- A Peer Verified check cannot be closed.

- A Closed check cannot be assigned again.

- The review note is optional.

- The review note can contain up to 500 characters.

### **8.2 Who Can Close a Check?**

Only the side that originally assigned the check can close it.

**Company Assignment:**

- Security Company can close the check.

- Company Role can close the check when their role includes the **Close Peer Verification** permission.

**Site Supervisor Assignment:**

- A Site Supervisor can close a check that was assigned by a Site Supervisor.

**Restrictions:**

- A Company user cannot close a check assigned by a Site Supervisor.

- A Site Supervisor cannot close a check assigned by a Company user.

- Site Management cannot close a check.

### **8.3 Assign Again**

The Assign Again option is available only when a check has Failed.

The process asks the user to select:

- Colleagues who are currently checked in.

- A new deadline.

When a failed check is assigned again:

- The previous photo is cleared.

- The previous failure information is cleared.

- The status changes back to Pending.

- The person who assigns it again becomes the new assigning person.

- The close permission follows the new assigning person.

**Permission Requirement:**

Company Role must have the **Assign Peer Verification Again** permission.

**Notification Failure Handling:**

If the newly selected colleagues cannot be notified, the failed check is restored to its previous state.

## **9. Peer Verification List and Filters**

### **9.1 List Sorting and Search**

The Peer Verification list displays the newest records first.

The list supports:

- Search by employee name.

- Search by the colleague who submitted the proof.

- Filter by status.

- Filter by start date and end date.

**Date Filter Validation:**

- The date range cannot extend beyond today according to the company's timezone.

### **9.2 Export**

- Excel export is not available.

- PDF export is not available.

### **9.3 Deadline Validation When Opening the List**

Opening the Peer Verification list also checks for Pending records whose deadlines have already passed.

Any overdue check is immediately marked Failed.

### **9.4 List Columns**

Each row displays:

- Employee being verified.

- Colleague or colleagues selected.

- Person who assigned the check.

- Site.

- Deadline.

- Status.

For Failed records, the failure reason is also displayed.

### **9.5 Detail View**

The detail screen displays:

- Submitted photo, if available.

- Photo submission time.

- Submitted note.

- Review note.

**Photo Permission:**

Company Role can view the submitted photo only when their role includes the **View Peer Verification Photo** permission.

## **10. Panel-Wise Access and Permissions**

### **10.1 Admin Panel**

Peer Verification is not available in the Admin panel.

Admin and Sub Admin cannot:

- Assign Peer Verification checks.

- Review Peer Verification checks.

- Receive Peer Verification notifications.

### **10.2 Company Panel**

**Available Menu:**

- Web: Peer Verification.

- Mobile App: Peer Verification.

**Access Rules:**

- Security Company can always access the Peer Verification menu.

- Company Role can access the menu only when their role includes the **Peer Verification List** permission.

- The list displays records belonging to that company only.

- The list can be filtered by site.

**Available Actions:**

- Assign a new check.

- Assign a failed check again.

- Close an eligible check.

These actions follow the permission rules defined in Sections 2 and 8.

On the mobile application, the Company can also assign a check directly from an employee record when the user has the required assignment permission.

### **10.3 Site Management Panel**

**Available Menu:**

- Web: Peer Verification.

**Access Rules:**

- The list displays records belonging to that site only.

- No site filter is required.

- Site Management can open a check and view its photo.

**Restrictions:**

Site Management cannot:

- Assign a check.

- Assign a failed check again.

- Close a check.

The mobile application does not accept Site Management login.

### **10.4 Site Supervisor**

**Available Menu:**

- Mobile App: Peer Verification.

**Access Rules:**

- The list displays checks for sites assigned to that supervisor.

- No site filter is required.

**Available Actions:**

- Assign a new check.

- Open a check.

- Close a check assigned by a Site Supervisor.

- Assign a failed check again.

**Web Access:**

- The small web menu does not include Peer Verification.

- The page can still be opened.

- The same assignment and permission rules apply.

### **10.5 Guard**

**Available Menu:**

- Mobile App: Peer Verification.

**Access Rules:**

- The list displays only Pending checks.

- The Guard must be named as a colleague on the check.

- Records are sorted by the soonest deadline first.

If no assignments exist, the screen displays:

**There are no Peer Verification assignments.**

**Available Actions:**

- Open an assigned check.

- Navigate to the camera screen.

- Submit the required photo or note.

**Restrictions:**

A Guard cannot:

- Start a Peer Verification check.

- Close a check.

- Open the Company Peer Verification list.

## **11. Summary of Key Business Rules**

| **Area**              | **Business Rule**                                                               |
|-----------------------|---------------------------------------------------------------------------------|
| Purpose               | Confirm that a colleague is physically present at the same site.                |
| Assignment            | Security Company, authorized Company Role, or assigned Site Supervisor.         |
| Employee eligibility  | Must be an active Guard who is currently checked in at the selected site.       |
| Colleague eligibility | Must be another active Guard checked in at the same site.                       |
| Colleague count       | Minimum 1 and maximum 20.                                                       |
| Deadline              | 5–240 minutes; default 30 minutes.                                              |
| Existing check        | Only one open check per guard on the current check-in.                          |
| Leave and week off    | Approved leave or week off blocks both employee and colleague selection.        |
| Proof                 | Live photo or note when a photo cannot be taken.                                |
| Gallery photo         | Not accepted.                                                                   |
| Location              | Mandatory for both photo and note submissions.                                  |
| Site configuration    | Site map point and allowed radius are required.                                 |
| First accepted proof  | First valid submission completes the check.                                     |
| Successful result     | Status becomes Peer Verified.                                                   |
| Failed result         | Deadline expiry, outside-site submission, or employee checkout.                 |
| Background job        | Checks overdue Pending records every 10 minutes.                                |
| Reassignment          | Available only for Failed checks.                                               |
| Close                 | Available only for Pending or Failed checks.                                    |
| Peer Verified         | Cannot be closed.                                                               |
| Payroll               | No salary or payroll effect.                                                    |
| Notifications         | In-app notifications only.                                                      |
| Export                | Excel and PDF export are not available.                                         |
| Admin panel           | Admin and Sub Admin cannot access or manage Peer Verification.                  |
| Record history        | Closing a check does not delete it; proof and review information remain stored. |

**Support Ticket Summary**

A support ticket is a request for help. This note describes who can open one, which company it belongs to, who is asked to work it, and how it moves until it is closed. The same rules are used on the web panel and in the mobile app.

There are two paths. The first stays inside the company. A Guard, a Site Supervisor, or Site Management opens the ticket, and the Security Company assigns it. The second is between the company and the Admin. The company is the client of the platform. The company, or a company role user, opens that ticket, and the Admin assigns it to a Sub Admin.

On both paths the ticket belongs to the company of the person who opened it. There is no company list on the create screen. The company is filled in from the signed-in account. Closing the create screen does not delete the ticket. It stays in the list with its status. Ticket chat is separate from the inbox. There is no payroll effect.

A ticket has two statuses. Work status is Open, Response, or Closed. Review is Pending review, Approved, or Escalated. A reply in the chat moves the work status to Response. Closing sets the work status to Closed and leaves the review status as it was.

# **1. Which company the ticket uses**

The create screen does not ask for a company. The ticket is stored against the company of the person who is signed in. If that account has no company, the ticket is refused.

A Guard uses their own company and must also select a Company Role. That role must be an active role of the same company. Site Management uses its own company and does not select a Company Role. A Site Supervisor uses their own company and must also select a Company Role, again an active role of that same company. The Security Company uses its own company and does not select a role. A company role user who opens a ticket to the Admin uses the same company and also does not select a role.

A role from another company is refused. A role that is turned off, or that has been deleted, is refused.

| **Opener**        | **Company** | **Company Role on create**                                                     | **Also stored**                      | **First notice**                                  | **Start**                        |
|-------------------|-------------|--------------------------------------------------------------------------------|--------------------------------------|---------------------------------------------------|----------------------------------|
| Guard             | Own company | Required. Active role of that company with ticket list, chat, and send message | Guard's site, when the guard has one | Security Company. The chosen role is not told yet | Work Open. Review Pending review |
| Site Supervisor   | Own company | Required. Same role list as a Guard                                            | —                                    | Security Company. The chosen role is not told yet | Work Open. Review Pending review |
| Site Management   | Own company | No field. A sent role is ignored                                               | —                                    | Security Company                                  | Work Open. Review Pending review |
| Company           | Own company | No field. This ticket is for the Admin                                         | —                                    | Each Admin                                        | Work Open. Review Pending review |
| Company Role user | Own company | No field. Same screen as the Company                                           | —                                    | Each Admin                                        | Work Open. Review Pending review |

Subject and message are required. Files can be attached. The Company Role field is added only for a Guard and a Site Supervisor.

For a Guard, the Company Role field is required. The list is that company's roles which can open the support ticket list, read the ticket chat, and send a message. If no such role exists, the ticket cannot be sent. A Site Supervisor uses the same required list. Site Management sees subject, message, and files only. Sending a role with a Site Management ticket is ignored. The Company screen is also subject, message, and files. That ticket is for the Admin. A company role user uses this same screen.

The role a Guard or a Site Supervisor picks is saved on the ticket. It is the role the company sees already selected when they later approve the ticket. They can keep it or change it. The people on that role are not notified at this step.

# **2. What a Guard ticket also stores**

When a Guard sends a ticket, the guard's site is stored with it. That site is the Site Management account on the guard. It is used later if the company assigns the ticket to Site Management or to a Site Supervisor. The guard does not pick the site on the create screen. If the guard has no site, the ticket can still be created. A later assignment to a site or to a site supervisor is refused until a site can be found.

# **3. The assignment dropdown**

The company uses one assignment dropdown for an inside-company ticket. It is used when the company approves a ticket from a Guard, a Site Supervisor, or Site Management, and again when that ticket is assigned after it has been approved or escalated. The first choice is who the ticket goes to. The choices depend on who opened the ticket.

A Guard ticket can go to a Site Supervisor, to Site Management, or to a Company Role. A Site Supervisor ticket can go to Site Management or to a Company Role. A Site Management ticket can go only to a Company Role. A choice outside that list is refused. A ticket opened by the Company, or by a company role user, does not use this dropdown. The Admin assigns that ticket to a Sub Admin role.

| **Opened by**   | **Site Supervisor**                  | **Site Management**                                       | **Company Role** |
|-----------------|--------------------------------------|-----------------------------------------------------------|------------------|
| Guard           | Yes. Supervisors of the guard's site | Yes. The guard's stored site, or the guard's current site | Yes              |
| Site Supervisor | No                                   | Yes. Sites this supervisor is assigned to                 | Yes              |
| Site Management | No                                   | No                                                        | Yes              |

| **Assignment**  | **Who is selected**                                                                    | **If the name is left blank**     | **Refused when**                                                                                              |
|-----------------|----------------------------------------------------------------------------------------|-----------------------------------|---------------------------------------------------------------------------------------------------------------|
| Company Role    | Every active user on the role, or the named users on that role                         | The whole role is assigned        | The role has no users, lacks ticket list, chat, and send message, or the user is from another role or company |
| Site Supervisor | Supervisors of the guard's site. One supervisor is preselected                         | The first supervisor of that site | The ticket is not a Guard ticket, the guard has no site, or the site has no supervisor                        |
| Site Management | The guard's site, or one site assigned to the Site Supervisor. One site is preselected | The first assigned site           | No site can be found                                                                                          |

Company Role is available for every ticket the company approves. The list is the same company's roles that include the support ticket list, the ticket chat, and sending a message. A role without those permissions cannot be chosen. If the person who opened the ticket already picked a role, that role is selected when the dialog opens. The company can change it. If no person is picked, every active user on that role can work the ticket. The company may instead name one or more active users who already have that role, in the same company. If people are picked, only those people are assigned. A user from another role, or from another company, is refused. A role with nobody on it cannot be used. The dialog says the role has no users, and the approve is refused. Assignment notes are optional.

Assigning a Guard ticket to a Site Supervisor is available only on a Guard ticket. The list is the Site Supervisors of the guard's site. If there is one supervisor, that person is selected. If there are several, the company must pick one. If the company sends the assignment without a name, and the site has supervisors, the first supervisor of that site is used. If the guard has no site, or the site has no Site Supervisor, the assignment is refused.

Assigning to Site Management depends on who opened the ticket. For a Guard, the ticket goes to the guard's site stored when the ticket was created. If that site is missing, the guard's current site is used. If there is still no site, the assignment is refused. For a Site Supervisor, the list is the sites this supervisor is assigned to. One site is selected automatically. Several sites require a choice. If none is sent, the first assigned site is used. If the supervisor has no site, the assignment is refused. A ticket opened by Site Management is not assigned to a site.

Notes are optional. After the review is Approved, or after it is Escalated, the ticket can be assigned again. The dropdown still follows the same rules. The new assignment replaces the previous one. A Company Role assignment clears any Site Supervisor or Site Management assignment. A site assignment clears the Company Role and any specific people. The new assignees are told. A user on the CEO role cannot assign an escalated ticket back to the CEO role.

# **4. Who is told, and who can approve**

When a Guard, a Site Supervisor, or Site Management sends a ticket, the Security Company is told. The role saved on a Guard or Site Supervisor ticket is not told yet. Work status starts Open. Review starts Pending review.

When the Company, or a company role user, sends a ticket, each Admin is told. There is no company approval step. The ticket is already with the Admin.

The Security Company can approve while the review is still Pending review and the ticket is not closed. The assignment is required. Review becomes Approved. The assigned people are told. The person who opened the ticket is included when the company writes on the ticket after that. A company role user does not approve a ticket that is still Pending review. A user on the CEO role can assign the ticket after it has been escalated. A closed ticket cannot be approved. A ticket that was not opened by a Guard, a Site Supervisor, or Site Management cannot be approved by the company. If the ticket was already processed, the second action is refused.

Opening a ticket shows the subject, the first message, the chat, who it is assigned to, and the history of create, approve, assign, and escalate. The list can be searched and filtered by status and by the date the ticket was created.

| **Actor**       | **Pending review**                                             | **Approved or Escalated**                                                                                          | **Cannot**                                                                                               |
|-----------------|----------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------|
| Guard           | Own tickets only                                               | Own tickets only                                                                                                   | Approve, or use the assignment dropdown                                                                  |
| Site Supervisor | Own tickets                                                    | Own tickets, plus Guard tickets assigned to this supervisor                                                        | Approve                                                                                                  |
| Site Management | Own tickets                                                    | Own tickets, plus Guard or Site Supervisor tickets assigned to this site                                           | Approve                                                                                                  |
| Company         | Approves with an assignment. Review becomes Approved           | Can assign again. Sees that company's tickets, split into platform, Employee, Site Management, and Site Supervisor | Approve a closed ticket, or a ticket that was not opened by a Guard, Site Supervisor, or Site Management |
| Company Role    | Does not approve. Does not see the ticket until it is assigned | Sees a ticket assigned to the role or by name. Can reply. A CEO user can assign an escalated ticket                | Approve while Pending review, or send an escalated ticket back to the CEO role                           |
| Admin           | Platform tickets only. Assigns to a Sub Admin role             | Does not assign again while a Sub Admin holds an Approved ticket. Can assign again after Escalated                 | See inside-company tickets on this list                                                                  |

When the company approves, the assigned people are told. The person who opened the ticket is included when the company writes on the ticket after that. A second action on a ticket that was already processed is refused.

A Guard sees their own tickets on the mobile app, and on the web where the guard can open them. The guard does not approve a ticket and does not use the assignment dropdown. A Site Supervisor sees their own tickets, and tickets the company assigned to this supervisor after approval. Those assigned tickets were opened by a Guard. The supervisor does not approve. Site Management sees its own tickets, and tickets assigned to this site after approval. Those assigned tickets were opened by a Guard or by a Site Supervisor. This panel does not approve.

The company menu splits tickets into platform, Employee, Site Management, and Site Supervisor. The platform list is the ticket with the Admin. Approve and assign on the other three lists use the dropdown above. A company role user sees an inside-company ticket when it is assigned to their role, or to them by name, and the review is Approved or Escalated. They can read it and reply when the role includes those permissions. The same user can also open a ticket to the Admin, without selecting a role. The Admin reads tickets that the company, or a company role user, opened, and assigns those to a Sub Admin role. A Sub Admin sees a platform ticket when it is assigned to their role, or to them by name.

# **5. When a ticket moves to the CEO**

A job checks open tickets from a Guard, a Site Supervisor, or Site Management. The company sets two times, in minutes, under company settings. Support Ticket Reminder Interval defaults to 1,440 minutes, which is 24 hours. Support Ticket Escalation Interval defaults to 2,880 minutes, which is 48 hours. These times do not apply to a ticket between the company and the Admin. That ticket uses the Admin's settings.

While the review is Pending review, the reminder goes to the Security Company. This wait does not by itself move the ticket to the CEO. Escalation starts after the company has approved the ticket. The CEO role must include the support ticket permissions, and an active user must be on that role. If nobody is on the CEO role, the company dashboard warns that support tickets cannot escalate correctly.

| **Review**                                                                     | **What happens**                                                                                                                                                                                                                        |
|--------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Pending review                                                                 | The reminder goes to the Security Company. The ticket stays with the company. Escalation starts only after approval.                                                                                                                    |
| Approved, and an active CEO user exists on a role with the support permissions | After the escalation wait from assignment, the ticket moves to the CEO role. Site, Site Supervisor, and named people are cleared. Review becomes Escalated. CEO users and the previous assignees are told. Site Management is not told. |
| Approved, and no CEO user                                                      | The assignment is cleared. Review becomes Escalated. The Security Company is told, and the company can assign the ticket.                                                                                                               |
| Escalated with no assignee, and a CEO user is added later                      | The ticket is assigned to the CEO role once that role has the support permissions and an active user.                                                                                                                                   |

If nobody is on the CEO role, the company dashboard warns that support tickets cannot escalate correctly.

# **6. Ticket between the Company and the Admin**

This is the ticket from the client to the platform. The Security Company, or a company role user, opens it from the company panel, on the platform support list. The ticket uses that company. The create screen asks for a subject and a message, and files can be attached. It does not ask for a company, a Company Role, a site, or a Site Supervisor.

A Guard, a Site Supervisor, and Site Management do not open this ticket. The company does not approve it. Work status starts Open. Review starts Pending review. Each Admin is told as soon as it is sent. The people inside the company, other than the company side that can open this list, are not asked to work it.

The Security Company opens it and sees every platform ticket of that company, including one opened by a company role user. The Security Company can read the chat and can close the ticket. A company role user opens it from the same screen and does not select a role. They can read the platform tickets of that company and can close one they are allowed to open. The Admin list is only these tickets. The Admin can assign one, read the history, and open the chat while the ticket is still with the Admin. A Sub Admin sees a ticket after the Admin has assigned it, and only while the review is Approved. If the Admin named people, only those people see it. If the Admin named only the role, every active Sub Admin on that role sees it. The role must include the support ticket list. Reading the chat and sending a message need the matching permissions on that role.

The Admin assigns the ticket to a Sub Admin role. The list is the Admin's own roles that can open the support ticket list, read the ticket chat, and send a message. A company role cannot be chosen. Site Supervisor and Site Management are not on this screen. A role that is turned off, or that belongs to a company, is refused. If no person is picked, every active Sub Admin on that role can work the ticket. The Admin may name one or more active Sub Admin users who already have that role. A user from another role is refused. A role with nobody on it cannot be used. Assignment notes are optional. Assigning sets the review to Approved and tells the Sub Admin users. The previous site or company-role fields on this ticket are cleared, because this assignment is only a Sub Admin role.

The Admin can assign while the review is Pending review and nobody is assigned yet. After the ticket has come back as Escalated, the Admin can assign it again. While a Sub Admin still holds the ticket, the review is Approved and the Admin does not assign it again. A closed ticket cannot be assigned.

The chat is the working thread. It is separate from the inbox. A reply moves the work status to Response. Who is told depends on who writes, and on whether a Sub Admin currently holds the ticket. If the company writes while the ticket is still with the Admin, each Admin is told. This is Pending review, or Escalated after the Sub Admin assignment was cleared. If the company writes while a Sub Admin holds the ticket, the assigned Sub Admin users are told. If no person was named, every active user on that Sub Admin role is told. The Admin is not told on this reply.

The Admin can write while the ticket is still with the Admin, and cannot write while a Sub Admin holds it. The Security Company is told, and so are the company role users of that company. A Sub Admin can write only when the review is Approved and the ticket is assigned to their role, or to them by name. The Security Company is told, and so are the company role users of that company.

The Security Company can close this ticket. A company role user can close a platform ticket they are allowed to open. The Admin can close it while it is still with the Admin, and cannot close it while a Sub Admin holds it. A Sub Admin can close it when they can see it. Closing sets the work status to Closed, records who closed it, and tells the other side. The review status stays as it was.

| **Step**                                | **Rule**                                                                                                                                                                                                                                                                                                          |
|-----------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Start                                   | Work is Open. Review is Pending review. Each Admin is told. Other people inside the company are not asked to work it.                                                                                                                                                                                             |
| Who can read it                         | The Security Company sees every platform ticket of that company and can close one. A Company Role user can read the company's platform tickets and close one they are allowed to open. The Admin list contains only these tickets. A Sub Admin sees a ticket after assignment, and only while review is Approved. |
| Admin assigns                           | To an Admin Sub Admin role with ticket list, chat, and send message. The whole role, or named Sub Admins on that role. A company role, a site, and Site Management cannot be chosen. An inactive role or a company-owned role is refused. A role with nobody on it cannot be used.                                |
| After assign                            | Review becomes Approved. Those Sub Admins are told. Site and company-role fields are cleared. Notes are optional.                                                                                                                                                                                                 |
| Assign again                            | Allowed while Pending review and nobody is assigned, and again after Escalated. Not while a Sub Admin still holds the ticket. Not when the ticket is closed.                                                                                                                                                      |
| Company writes, ticket still with Admin | Each Admin is told. This is Pending review, or Escalated after the Sub Admin assignment was cleared.                                                                                                                                                                                                              |
| Company writes, Sub Admin holds it      | The named Sub Admins are told, or every active user on that role. The Admin is not told.                                                                                                                                                                                                                          |
| Admin writes                            | Only while the ticket is still with the Admin. The Security Company and that company's Company Role users are told.                                                                                                                                                                                               |
| Sub Admin writes                        | Only when review is Approved and the ticket is assigned to their role or to them by name. The Security Company and that company's Company Role users are told.                                                                                                                                                    |
| Reply                                   | Work status becomes Response. Chat is separate from the inbox.                                                                                                                                                                                                                                                    |
| Close                                   | The Security Company, an allowed Company Role user, the Admin while the ticket is still with the Admin, or a Sub Admin who can see it. Work becomes Closed. Review stays as it was. The other side is told.                                                                                                       |

A job checks open tickets that the company, or a company role user, sent to the Admin, after a Sub Admin has been assigned. The times are the Admin's settings, not the company's. The reminder defaults to 1,440 minutes and the escalation defaults to 2,880 minutes. The shortest allowed value is 5 minutes. The longest is 10,080 minutes, which is 7 days. The reminder must be shorter than the escalation. The clock starts when the ticket was assigned.

While the review is Approved, the reminder goes to the assigned Sub Admin users. If no person was named, it goes to every active user on that role. When the escalation wait has passed, the Sub Admin assignment is cleared. Review becomes Escalated. The Admin is told, and so are the people who were assigned. The history note says the ticket was returned to the Admin because there was no response. This happens once. A ticket that is already escalated is not escalated again by the same wait. The Admin can assign the escalated ticket to a Sub Admin role again. That assignment sets the review back to Approved and starts the clock again.

# **7. What the ticket keeps**

The ticket keeps the opener, the opener's type, the company taken from that account, the subject, the message, any files, the work status, and the review status. When a Guard or a Site Supervisor selected a Company Role, that role is kept. A Guard ticket also keeps the guard's site, so a later site assignment can be resolved. After approval it keeps the assignment type, the Company Role or the site or the Site Supervisor, the specific people when any were picked, the assignment note, who acted, and when. A ticket to the Admin keeps the Sub Admin role and the specific Sub Admin users instead. The history records created, approved, assigned, escalated, and closed.

| **Kept on the ticket**    | **Detail**                                                                                        |
|---------------------------|---------------------------------------------------------------------------------------------------|
| Opener                    | Who opened it, and that person's type                                                             |
| Company                   | Taken from the signed-in account                                                                  |
| Content                   | Subject, message, and any files                                                                   |
| Status                    | Work status and review status                                                                     |
| Requested role            | The Company Role a Guard or Site Supervisor selected                                              |
| Guard site                | The Site Management account on the guard, used for a later site assignment                        |
| Inside-company assignment | Assignment type, Company Role or site or Site Supervisor, named people, note, who acted, and when |
| Platform assignment       | Sub Admin role and the named Sub Admin users                                                      |
| History                   | Created, approved, assigned, escalated, and closed                                                |
| Payroll                   | No payroll effect                                                                                 |

**Chat Module**

*One-to-one chat and group chat — who can talk to whom*

This document describes the inbox chat: one-to-one conversations and group conversations. It is separate from support-ticket chat. Ticket threads live on the support ticket and are not part of this inbox.

The rules below are the rules enforced by the server. A person only appears in the contact list when they are active and not deleted. Nobody can chat with themselves.

Chat is available to every signed-in user of these types. It is not gated by a role permission string.

| **User type**                                                                                          | **Where chat appears**                                                                            |
|--------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------|
| **Admin**                                                                                              | Web panel, Chat menu                                                                              |
| **Sub-Admin**                                                                                          | Web panel, Chat menu                                                                              |
| **Company (Security Company)**                                                                         | Web panel, Chat menu                                                                              |
| **Company Role (CEO, HR, Finance, Sales, Operations, Technical Support, and any custom company role)** | Web panel, Chat menu. Same inbox as the Security Company. No extra permission is required.        |
| **Site Management**                                                                                    | Web panel, Chat menu                                                                              |
| **Site Supervisor**                                                                                    | Mobile app. The web route accepts this user, but the Site Supervisor web menu does not show Chat. |
| **Guard**                                                                                              | Mobile app                                                                                        |

“Company Management” in this document means the Security Company account, not Site Management and not a Company Role user.

# **1. Who can chat with whom**

One-to-one chat follows the table below. Each row is limited to the sender’s own company, except Admin and Sub-Admin, who are platform accounts.

| **Who**              | **Can start a one-to-one chat with**                                                                                                      | **Limit**                                                                                                                                  |
|----------------------|-------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------|
| **Guard**            | Same-site Guards, Site Supervisors on that site, that site’s Site Management, the Security Company, and that company’s Company Role users | Only the guard’s assigned site. A guard with no site can talk only to the Security Company and Company Role users. Not Admin or Sub-Admin. |
| **Site Management**  | Guards on its own site, Site Supervisors assigned to its own site, the Security Company, and that company’s Company Role users            | Not other sites, not Admin, not Sub-Admin.                                                                                                 |
| **Site Supervisor**  | Guards on assigned sites, those Site Management accounts, the Security Company, and that company’s Company Role users                     | Also other Site Supervisors who share at least one assigned site. Not Admin or Sub-Admin.                                                  |
| **Security Company** | Guards, Site Management, Site Supervisors, and Company Role users of that company, plus every Admin and every Sub-Admin                   | Own company only, except Admin and Sub-Admin, who are platform-wide. Not other Security Companys.                                          |
| **Company Role**     | Same people as the Security Company, and also the Security Company                                                                        | Own company only, plus every Admin and every Sub-Admin.                                                                                    |
| **Admin**            | Security Companys, and Sub-Admins                                                                                                         | Not Company Role staff, not sites, not guards, not other Admins.                                                                           |
| **Sub-Admin**        | Security Companys, and Admins                                                                                                             | Not Company Role staff, not sites, not guards, not other Sub-Admins.                                                                       |

One-to-one chat never crosses companies, except that a Security Company or a Company Role user can talk to the platform Admin and Sub-Admin accounts.

Group chat uses the creator’s list, not a check between every pair. A group can therefore contain two people who are not allowed to open a one-to-one chat. Details are in section 3.

# **2. One-to-one chat**

## **2.1 How a conversation starts**

Either person opens the other from the contact list and sends a message. The server checks the sender’s allowed contacts on every send. If the check fails, the message is rejected.

Each pair has one conversation. The id is the two user ids sorted and joined, so it does not matter who sent the first message. Both people have their own inbox row (unread count, clear point, and delete-for-me).

## **2.2 Guard**

A guard’s site is the Site Management stored on the guard profile.

| **Participant**      | **Allowed when**                                                                     |
|----------------------|--------------------------------------------------------------------------------------|
| **Another Guard**    | Both guards are assigned to the same Site Management.                                |
| **Site Management**  | That account is the guard’s assigned site.                                           |
| **Site Supervisor**  | That supervisor is assigned to the guard’s site.                                     |
| **Security Company** | That owner is the guard’s company.                                                   |
| **Company Role**     | That user belongs to the guard’s company. Any company role, not a single department. |

Not allowed: Admin, Sub-Admin, guards on another site, another company’s people, a Site Management account that is not the guard’s site, a Site Supervisor who is not assigned to the guard’s site.

If the guard has no site assigned, the contact list is only the Security Company and the Company Role users of that company.

## **2.3 Site Management**

| **Participant**      | **Allowed when**                              |
|----------------------|-----------------------------------------------|
| **Guard**            | The guard is assigned to this site.           |
| **Site Supervisor**  | The supervisor is assigned to this site.      |
| **Security Company** | Owner of this site’s company.                 |
| **Company Role**     | Any Company Role user of this site’s company. |

Not allowed: Admin, Sub-Admin, another Site Management account, guards or supervisors of another site, another company.

## **2.4 Site Supervisor**

A supervisor may be assigned to more than one site. Contacts are the union of those sites.

| **Participant**             | **Allowed when**                                                          |
|-----------------------------|---------------------------------------------------------------------------|
| **Guard**                   | The guard is assigned to one of the supervisor’s sites.                   |
| **Site Management**         | The supervisor is assigned to that site.                                  |
| **Another Site Supervisor** | The two supervisors share at least one assigned site in the same company. |
| **Security Company**        | Owner of the supervisor’s company.                                        |
| **Company Role**            | Any Company Role user of that company.                                    |

Not allowed: Admin, Sub-Admin, a supervisor with no shared site, guards or sites outside the assignment, another company.

## **2.5 Security Company**

| **Participant**     | **Allowed when**                      |
|---------------------|---------------------------------------|
| **Guard**           | Belongs to this company. Any site.    |
| **Site Management** | Belongs to this company.              |
| **Site Supervisor** | Belongs to this company.              |
| **Company Role**    | Belongs to this company.              |
| **Admin**           | Any active Admin on the platform.     |
| **Sub-Admin**       | Any active Sub-Admin on the platform. |

Not allowed: another Security Company, people of another company.

## **2.6 Company Role**

Same list as the Security Company, plus the Security Company of their own company.

Not allowed: another company’s people, except platform Admin and Sub-Admin accounts.

A Company Role user can open a chat with an Admin or a Sub-Admin, because those accounts are on the Company Role contact list. An Admin or Sub-Admin cannot open a chat with a Company Role user, and cannot send a reply into that thread, because their contact list contains Security Companys only. Security Company with Admin, and Security Company with Sub-Admin, work in both directions.

## **2.7 Admin**

| **Participant**      | **Allowed when**                             |
|----------------------|----------------------------------------------|
| **Security Company** | Any active Security Company on the platform. |
| **Sub-Admin**        | Any active Sub-Admin.                        |

Not allowed in one-to-one chat: other Admins, Company Role users, Site Management, Site Supervisors, Guards.

Two Admins can still sit in the same group if a group creator adds both. See section 3.

## **2.8 Sub-Admin**

| **Participant**      | **Allowed when**                             |
|----------------------|----------------------------------------------|
| **Security Company** | Any active Security Company on the platform. |
| **Admin**            | Any active Admin.                            |

Not allowed in one-to-one chat: other Sub-Admins, Company Role users, Site Management, Site Supervisors, Guards.

## **2.9 One-to-one matrix**

Read the row as “this person can open a one-to-one chat with…”. “Own company” means the same company. “Own site” means the guard’s assigned site, or the site the other person is tied to, as defined above.

| **From**             | **Guard**                | **Site Management** | **Site Supervisor**          | **Security Company** | **Company Role** | **Admin**                    | **Sub-Admin**                |
|----------------------|--------------------------|---------------------|------------------------------|----------------------|------------------|------------------------------|------------------------------|
| **Guard**            | Same site                | Own site only       | Supervisors of own site      | Own company          | Own company      | No                           | No                           |
| **Site Management**  | Guards of this site      | No                  | Supervisors of this site     | Own company          | Own company      | No                           | No                           |
| **Site Supervisor**  | Guards of assigned sites | Assigned sites      | Supervisors who share a site | Own company          | Own company      | No                           | No                           |
| **Security Company** | Own company              | Own company         | Own company                  | No                   | Own company      | Yes, all                     | Yes, all                     |
| **Company Role**     | Own company              | Own company         | Own company                  | Own company          | Own company      | Yes, all (they can start it) | Yes, all (they can start it) |
| **Admin**            | No                       | No                  | No                           | Yes, all owners      | No               | No                           | Yes, all                     |
| **Sub-Admin**        | No                       | No                  | No                           | Yes, all owners      | No               | Yes, all                     | No                           |

## **2.10 When a one-to-one chat stops**

The thread stays in the inbox and is marked stopped. New messages are rejected until it resumes, where resume is allowed.

| **What happened**                                          | **Which threads stop**                                                                                                                                                                                                                                                                   | **Can it resume**                                                                                                                                                                                                                                                                                                  |
|------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Guard is moved to another site, or the site is cleared** | Guard with Site Management, and Guard with Site Supervisor, for threads tied to the old site.                                                                                                                                                                                            | Yes, if the guard is put back on that site and the supervisor is still assigned. Guard with Guard, Guard with Company, and Guard with Company Role are not site-tied, so this event does not stop them. A later send still checks the contact rules, so two guards who are no longer on the same site cannot send. |
| **Site Supervisor is removed from a site**                 | That supervisor with that Site Management. Guard with that supervisor for threads scoped to that site. Supervisor with supervisor only when they no longer share any site. If they still share another site, the thread stays open and the stored site moves to a remaining shared site. | Yes, when the supervisor is assigned to that site again, or when two supervisors share a site again.                                                                                                                                                                                                               |
| **User is deactivated**                                    | Every one-to-one thread that includes that user.                                                                                                                                                                                                                                         | Yes, when that user is activated again.                                                                                                                                                                                                                                                                            |
| **User is deleted**                                        | Every one-to-one thread that includes that user.                                                                                                                                                                                                                                         | No. Deletion stays stopped.                                                                                                                                                                                                                                                                                        |

A user who deletes a conversation only hides it on their own side. The other person still has it. Sending again brings the hidden side back.

# **3. Group chat**

## **3.1 Who can create a group**

| **User type**        | **Can create a group** |
|----------------------|------------------------|
| **Admin**            | Yes                    |
| **Sub-Admin**        | Yes                    |
| **Security Company** | Yes                    |
| **Company Role**     | Yes                    |
| **Site Management**  | Yes                    |
| **Site Supervisor**  | Yes                    |
| **Guard**            | No                     |

A guard can be added by someone else and can then read and send in that group. A guard cannot create a group, rename it, or add people.

The creator is the only group admin. There is one admin. The role cannot be transferred.

The group needs a name of 3 to 100 characters, at least one other member, and may have a description (up to 500 characters) and an image.

## **3.2 Who the creator may add**

The picker is the creator’s eligible list. Every added person must be on that list at the time they are added. People already in the group are hidden from the picker.

| **Creator**          | **May add**                                                                                                                                                                                        |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Admin**            | Any Admin, any Sub-Admin, any Security Company. Not Company Role, Site Management, Site Supervisor, or Guard.                                                                                      |
| **Sub-Admin**        | Any Admin, any Sub-Admin, any Security Company. Same exclusions as Admin.                                                                                                                          |
| **Security Company** | Own-company Company Role users, Site Management, Site Supervisors, and Guards, plus any Admin and any Sub-Admin.                                                                                   |
| **Company Role**     | Same as the Security Company, including the Security Company.                                                                                                                                      |
| **Site Management**  | Security Company, Company Role users of that company, Guards assigned to this site, Site Supervisors assigned to this site. Not Admin, not Sub-Admin, not other sites.                             |
| **Site Supervisor**  | Security Company, Company Role users of that company, Site Management accounts they are assigned to, Guards on those sites, and other Site Supervisors who share a site. Not Admin, not Sub-Admin. |
| **Guard**            | Cannot create or add.                                                                                                                                                                              |

Because the check is against the creator, not against every pair:

- A Security Company can put a Guard and an Admin in one group. Those two cannot open a one-to-one chat.

- An Admin can put two Admins, or two Sub-Admins, in one group. Those pairs cannot open a one-to-one chat.

- A Site Management user cannot put two sites in one group, because another Site Management account is not on their list.

- A guard who is later moved off the site stays in the group until someone removes them. Group membership is not recalculated when a site changes.

## **3.3 What each member can do**

| **Action**                                                           | **Who**                                                                                                              |
|----------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------|
| **Send and read messages, reply, edit own text, delete own message** | Any current member, including a Guard                                                                                |
| **See the member list**                                              | Any current member                                                                                                   |
| **Change the name, description, or image**                           | Group admin (the creator) only, and they must still be a member                                                      |
| **Add a member**                                                     | Group admin only. The new person must be on the admin’s eligible list at that moment.                                |
| **Remove a member**                                                  | Group admin only. The admin cannot remove themselves.                                                                |
| **Leave**                                                            | Any member except the group admin. The admin cannot leave. Deleting the group is how the admin exits.                |
| **Delete the whole group**                                           | Group admin only. The group is soft-deleted, every member’s inbox row is hidden, and stored group files are removed. |

System lines are written into the thread when someone is added, removed, or leaves. Those lines are not typed by a user.

A person who is removed, or who leaves, and is later added again sees only messages from the new join onward.

## **3.4 When a group changes because an account changes**

| **What happened**                                       | **Effect on the group**                                                                                                                      |
|---------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------|
| **A member is deactivated or deleted**                  | That person’s membership is removed. The group continues for everyone else. Turning the account back on does not put them back in the group. |
| **A guard changes site, or a supervisor is unassigned** | The group is not stopped and members are not removed. One-to-one site rules do not rewrite group membership.                                 |
| **The group admin’s account is deleted**                | Their membership is removed the same way as any other deleted user. The group remains for the other members. There is no second admin.       |

# **4. Messages (both chat types)**

| **Kind**                | **Code** | **Who can send it** | **Notes**                                                         |
|-------------------------|----------|---------------------|-------------------------------------------------------------------|
| **Text**                | 1        | Any participant     | Up to 2,000 characters. This is the only kind that can be edited. |
| **Image**               | 2        | Any participant     |                                                                   |
| **Video**               | 3        | Any participant     |                                                                   |
| **Audio**               | 4        | Any participant     |                                                                   |
| **Several attachments** | 5        | Any participant     | More than one file in a single message.                           |
| **Location**            | 6        | Any participant     | Latitude and longitude.                                           |
| **System**              | 7        | Server only         | Added, removed, or left.                                          |
| **PDF**                 | 8        | Any participant     |                                                                   |
| **Word document**       | 9        | Any participant     | .doc and .docx.                                                   |

Other message rules:

- Reply quotes an earlier message in the same thread.

- The sender may edit their own text while the edit window is open. The default window is 15 minutes. Admin settings can change that window. The window is platform-wide, not per company. Images and other file messages cannot be edited.

- The sender may delete their own message. The row stays, and the text and files are hidden.

- Clear chat hides history for that user only, from a cutoff time. The other person, or the rest of the group, still sees the old messages.

- Unread count is per person and updates live. A chat push is sent to the other person, or to the other group members. That push is not stored in the notification list.

- A stopped one-to-one thread rejects send, edit, and delete.

# **5. What this module does not include**

- Support-ticket chat. That thread is opened from a ticket, and its participants are the ticket’s requester and the people assigned or escalated on that ticket.

- News, announcements, policies, notes, and the manual notification blast. Those are one-way publishes, not conversations.

- A permission that can hide Chat for a Company Role or a Sub-Admin. Anyone of a chat-capable type can open the inbox.

# **Policy**

A policy is a written notice. The Admin, a Sub Admin, the Security Company, or Company Role write it once. The people it is for then open the same notice from My Policy, limited to the audience stored on it. It stores a title and a description in English, Hindi, Arabic, and Urdu, who it is for, an optional template, who created it, the company when a company created it, and whether it is active.

This is separate from leave policy. There is no approve step, no acknowledgement, and no payroll effect. Closing a screen does not delete it. Turning it off hides it from My Policy and leaves it on the create list. Delete hides it from both lists.

## **1. Who can create a policy**

- **Admin.** From the web panel, menu Policy. The Admin always sees this list and can add, edit, delete, and turn a policy on or off.

- **Sub Admin.** From the same web menu. The menu is shown when the role includes the policy list. Adding needs the add permission. Editing needs the edit permission. Deleting needs the delete permission. Turning a policy on or off needs the status permission.

- **Security Company.** From the web menu Policy, then Create Policy. The same screen is on the mobile app, under Settings, Policy, then Create Policy. The owner always sees it and can add, edit, delete, and turn a policy on or off for that company.

- **Company Role.** From the same web menu and the same phone menu. Create Policy is shown when the role includes the policy list. The Add button needs the add permission. The Edit button needs the edit permission. Saving a new policy or a change is allowed when the role has either the add permission or the edit permission. Delete needs the delete permission. Status needs the status permission.

Site Management, a Site Supervisor, and a Guard cannot create a policy. They only read the policies aimed at them. The Admin and a Sub Admin create policies for every company. A company creates policies for its own people.

## **2. What is saved**

- **Title.** Required in English, Hindi, Arabic, and Urdu. On the web, each title is 5 to 100 characters. On the phone, each title is 5 to 150 characters. The server accepts 2 to 255 characters.

- **Description.** Required in the same four languages. It is rich text. On the web, the plain text of each language is 15 to 1000 characters. On the phone, the plain text is 15 to 5000 characters. The server requires each language and at least 2 characters.

- **Languages on the phone.** A language left empty is filled from the first language that has text, before the policy is saved. On the web, each language is typed on its own tab.

- **Visible To.** Required. On the web the choices are Company, Site Management, Site Supervisor, and Employee. On the phone the choices are Company, Site, and Employee. Site on the phone is the Site Supervisor. The phone does not offer Site Management as its own choice. A policy already aimed at Site Management is labeled Employee on the phone.

- **Template.** Optional. It is a name chosen from the template list. On the web, the template and Visible To cannot be changed after the policy is saved. The title, the description, and the company role list can.

- **Status.** A new policy is active. Active is on. Inactive is off.

- **Creator.** The person who saved it, and whether that person is Admin, Sub Admin, the Security Company, or Company Role. A company policy stores that company. An Admin policy is not tied to one company.

The add and edit form does not attach files. The list is newest first. Search matches the English title and the English description.

## **3. Who the policy is for**

Visible To decides the kind of person. When Visible To is Company, a further audience is required. When Visible To is Site Management, Site Supervisor, or Employee, every person of that kind in scope receives it. No single site, supervisor, or employee is picked.

- **Admin or Sub Admin, Visible To Company.** They must choose Send to Security Company, one or more company roles, or both. All stands for every company role. All and a named role cannot be chosen together. Choosing All clears the named roles. Choosing a named role clears All. Send to Security Company cannot be changed after the policy is saved.

- **Security Company or Company Role, Visible To Company.** They must choose at least one company role, or All. The form does not offer Send to Security Company. A policy written by the company therefore reaches Company Role on the chosen roles. It does not appear on the Security Company’s My Policy.

- **Site Management, Site Supervisor, or Employee.** No role list is stored. Everyone of that type is the audience. An Admin policy reaches that type in every company. A company policy reaches that type in that company only.

On the create list, the Role column shows Security Company, All, or the role names, and only when Visible To is Company. For the other audiences the Role column is empty.

## **4. The same template and the same audience**

This check runs only when a template is chosen, and only when the policy is created. A policy with no template can be saved any number of times. Editing a policy does not run this check again.

- **Employee, Site Management, or Site Supervisor.** That template can be used only once for that audience. For the Security Company, the check stays inside that company. For Admin, the check looks at every policy that uses that template.

- **Company, and All.** All is blocked when that template is already given to All, or already given to any named role. The named roles have to be removed before All can be saved.

- **Company, and a named role.** A role is blocked when that role already has the same template.

- **Security Company.** On an Admin policy, Security Company is blocked when that template is already sent to the Security Company.

When Company Role create a policy, this same-template check is not limited to their company.

## **5. Policy templates**

A template is a label the policy can point to. It has a title in English, Hindi, Arabic, and Urdu, and a code. The code is stored in capitals and cannot be repeated. The add-policy form lists these titles. The template is optional.

Admin and a Sub Admin can add, change, and delete a template. There is no template screen in the web menu or on the phone. The form only lists templates that already exist. Delete hides the template. A policy that already uses it still shows the template name.

## **6. My Policy**

My Policy shows active policies only, newest first. An inactive policy stays on the create list and drops off My Policy. Turning it back on shows it again. Search matches the English title and the English description. The reader sees the title and description in the language of the screen, then English, then Hindi, Arabic, or Urdu when that language is empty.

- **Admin and Sub Admin.** They have no My Policy. They only keep the create list.

- **Security Company.** Policies aimed at Company that include the Security Company. Those are Admin policies with Send to Security Company checked. A policy the company wrote for its roles does not appear here.

- **Company Role.** Policies aimed at Company whose audience is All, or whose audience includes their role. This includes Admin policies with that audience and policies of their own company.

- **Site Management.** Policies aimed at Site Management, written by Admin or by their company.

- **Site Supervisor.** Policies aimed at Site Supervisor, written by Admin or by their company.

- **Guard.** Policies aimed at Employee, written by Admin or by their company.

Creating, editing, deleting, or turning a policy on or off does not send a notification. The policy appears when that person next opens My Policy. If an older policy notification is still on the phone, opening it goes to Create Policy for the Security Company and Company Role, and to My Policy for everyone else.

## **7. What each panel sees**

The create list is a table. It can be searched, filtered by Visible To, and filtered by Active or Inactive. The columns are a row number, title, description, Visible To, role, status, and actions. Opening a row shows every language, the template, the role, the status, and the date it was created. The page starts at 10 rows.

My Policy is a set of cards. Search runs when Enter is pressed or the search button is used. The page shows 12 cards. A card shows the title, a short description, who created it, and the date. Opening a card shows the language of the screen. There is no add, edit, delete, or status on this screen. There is no export on either screen.

- **Admin panel.** Web menu Policy. One list of policies created by Admin or Sub Admin. The Admin can add, edit, delete, and change status. A Sub Admin can do each of those only with the matching permission. They do not have My Policy.

- **Company panel.** Web menu Policy. With the policy list permission, the menu opens to Create Policy and My Policy. Without that permission, the menu is a single item that opens My Policy. The Security Company can add, edit, delete, and change status on every policy of that company. Company Role with the list permission see every policy of that company on Create Policy. They can edit any of those policies when the role includes edit. They can delete, or turn status on or off, only a policy they created themselves. On the phone, Settings shows Policy, then Create Policy and My Policy, for the owner and for Company Role. The phone menu is shown to Company Role even when the role has no policy permission. The create list on the phone still requires the list permission.

- **Site Management panel.** Web menu Policy. The card list of active policies aimed at Site Management. Read only.

- **Site Supervisor.** The mobile app, under Settings, My Policy. Read only. The small web menu does not include Policy.

- **Guard.** The mobile app, under Settings, My Policy. Read only. The guard web menu does not include Policy.

On the phone, Create Policy can be searched and filtered by Visible To (Company, Site, or Employee) and by status. The Visible To filter applies to the rows already loaded. The Inactive choice on the phone does not match the stored inactive value, so that filter returns no rows. The web status filter does return inactive policies.

## **8. Edit, status, and delete**

- **Edit.** On the web, the template, Visible To, and Send to Security Company stay as they were saved. Title, description, and the company role list can change. The Security Company can edit any policy of that company. Company Role can edit any policy of that company when the role includes edit. Admin can edit the policies on the Admin list. A Sub Admin needs the edit permission.

- **Status.** Active and Inactive switch with a confirm step. Inactive policies remain on the create list and leave My Policy. The Security Company can change status on any policy of that company. Company Role can change status only on a policy they created, and only with the status permission. Admin can change status on the Admin list. A Sub Admin needs the status permission.

- **Delete.** Delete asks for confirmation and then hides the policy. It does not erase the row. A hidden policy does not appear on the create list or on My Policy. The Security Company can delete any policy of that company. Company Role can delete only a policy they created, and only with the delete permission. Admin can delete from the Admin list. A Sub Admin needs the delete permission.

<!-- -->

- **Complaint Summary**

- A complaint is a written issue from the field or from a site. It is stored once. The company, company staff, Site Management, the site supervisor, and the employee then open the same complaint from their own screen, limited to what that person is allowed to see.

- It stores who filed it, the company, a complaint number, a subject, a description, a priority, optional files, and later the reply and the assignment. The same rules are used on the web panel and in the mobile app. There is no payroll effect.

- Two statuses run together. Work status starts as Pending. Review status starts as Pending review. The company owner approves the complaint and assigns it. The assignee replies and moves the work to In progress, then Resolved. A job reminds people and can escalate a complaint that sits too long.

- The complaint stays on the list after it is resolved. The person who filed it can change it or delete it only while review is still Pending review. When that person's account is deactivated or deleted, any complaint they filed that is still open is closed. Admin and Sub Admin have no complaint screen.

# **1. Who can file a complaint**

- Three people can file a complaint. An Employee files from the mobile app and chooses a company role. Their active site is stored with the complaint, so the company can later assign it to that site or to a supervisor on that site. A Site Supervisor also files from the mobile app and chooses a company role. Check-in is not required. Site Management files from the site web panel, on the Site Management complaint list, and leaves the company role empty.

- The company owner and company staff receive the complaint, approve it, assign it, and reply. They do not file one.

| **Filer**       | **Where**      | **Company Role on filing**               | **Also stored**            | **First notice** | **Start**                           |
|-----------------|----------------|------------------------------------------|----------------------------|------------------|-------------------------------------|
| Employee        | Mobile app     | Required. A company role of that company | The employee's active site | Company owner    | Work Pending. Review Pending review |
| Site Supervisor | Mobile app     | Required. A company role of that company | —                          | Company owner    | Work Pending. Review Pending review |
| Site Management | Site web panel | Left empty                               | —                          | Company owner    | Work Pending. Review Pending review |

- 

# **2. What is saved on the complaint**

- Each new complaint takes the next number, COM_1, COM_2, and so on. The company is the company that owns the person who filed it. Subject is 2 to 50 characters, using letters, numbers, and spaces. Description is 5 to 255 characters. Priority is Low, Medium, High, or Urgent. Medium is used when none is chosen.

- An employee or a site supervisor stores the company role they asked for. Site Management leaves that empty. When an employee files, the employee's active site is saved as the default site. Files on the complaint are optional. A reply can carry its own files. The latest reply, when one is sent, is 2 to 255 characters.

- After approval, the assignment is a company role, one site supervisor, or one Site Management account. Named people on a role can be included. A short note can be stored with the assignment. The complaint also keeps the times it was filed, approved, assigned, reminded, escalated, and resolved, including who resolved it. One timeline records created, updated, deleted, reply, status change, approved, reassigned, escalated, and closed.

| **Kept on the complaint** | **Detail**                                                                                                                         |
|---------------------------|------------------------------------------------------------------------------------------------------------------------------------|
| Number                    | COM_1, COM_2, and so on. Each new complaint takes the next number                                                                  |
| Filer                     | The person, and the type: Employee, Site Management, or Site Supervisor                                                            |
| Company                   | The company that owns the filer                                                                                                    |
| Subject                   | 2 to 50 characters. Letters, numbers, and spaces                                                                                   |
| Description               | 5 to 255 characters                                                                                                                |
| Priority                  | Low, Medium, High, or Urgent. Medium when none is chosen                                                                           |
| Requested role            | The company role an employee or a site supervisor asks for. Empty for Site Management                                              |
| Default site              | Saved when an employee files, from the employee's active site                                                                      |
| Files                     | Optional on the complaint. A reply can carry its own files                                                                         |
| Work status               | Pending, In progress, Resolved, or Closed                                                                                          |
| Review status             | Pending review, Approved, or Escalated                                                                                             |
| Reply                     | The latest reply, 2 to 255 characters when a reply is sent                                                                         |
| Assignment                | After approval: a company role, one site supervisor, or one Site Management account. Named people and a short note can be included |
| Times                     | Filed, approved, assigned, reminded, escalated, and resolved, including who resolved it                                            |
| History                   | Created, updated, deleted, reply, status change, approved, reassigned, escalated, and closed                                       |
| Payroll                   | No payroll effect                                                                                                                  |

- 

# **3. How a complaint moves**

- Filing sets work to Pending and review to Pending review. The company owner is told. While review is Pending review, the filer can change the subject, description, priority, requested role, and files. The filer can delete it. Delete hides the complaint and its files. The history keeps a deleted entry. A resolved complaint stays as it is. The company owner and company staff cannot delete it.

- The company owner approves it. Company staff do not approve. Approval sets review to Approved and assigns the complaint. An employee complaint can go to a company role, a site supervisor, or Site Management. A site supervisor complaint can go to a company role or Site Management. A Site Management complaint goes to a company role.

| **Filed by**    | **Company Role** | **Site Supervisor**                      | **Site Management**                                       |
|-----------------|------------------|------------------------------------------|-----------------------------------------------------------|
| Employee        | Yes              | Yes. A supervisor on the employee's site | Yes. The employee's stored site                           |
| Site Supervisor | Yes              | No                                       | Yes. The supervisor's first site when no person is picked |
| Site Management | Yes              | No                                       | No                                                        |

- 

- The role must be able to open the complaint list and reply. The company can name people on that role. When no people are named, every active person on that role can see it. Those people are told. If the company assigns Site Management or a site supervisor and does not pick a person, the employee's stored site, or the supervisor's first site, is used.

- After approval, the assignee replies. The reply can set work to In progress or Resolved, can add a reply, or can do both. Resolved stores who resolved it and when. A resolved or closed complaint takes no further reply. The company owner replies when the complaint has been escalated and nobody is assigned. In the other review states the company owner reads it.

- Reassignment is available after escalation. The company owner can reassign it. A company staff user can reassign it when their role is CEO. Reassignment sets review back to Approved and clears the escalation time. That CEO user cannot send it back to the CEO role.

- Closed is set when the filer's account is deactivated or deleted. That covers an employee, a Site Management account, and a site supervisor whose account-delete request is approved. The history records the close. Removing a supervisor from the site-supervisor screen leaves their open complaints as they are.

| **Step**            | **Rule**                                                                                                                                                                                       |
|---------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| File                | Work is Pending. Review is Pending review. The company owner is told.                                                                                                                          |
| Edit or delete      | Only the filer, and only while review is Pending review. Delete hides the complaint and its files. The history keeps a deleted entry.                                                          |
| Approve             | The company owner only. Review becomes Approved, and the complaint is assigned. Company staff do not approve.                                                                                  |
| Reply               | The assignee sets In progress or Resolved, adds a reply, or does both. Resolved stores who resolved it and when. A resolved or closed complaint takes no further reply.                        |
| Company owner reply | Used when the complaint is escalated and nobody is assigned. In the other review states the company owner reads it.                                                                            |
| Reassign            | After escalation. The company owner, or a company staff user whose role is CEO. Review returns to Approved and the escalation time is cleared. A CEO user cannot send it back to the CEO role. |
| Close               | Set when the filer's account is deactivated or deleted. The history records the close. Removing a supervisor from the site-supervisor screen leaves their open complaints as they are.         |

- 

# **4. Who is told**

- The notice follows the step. Filing tells the company owner. Approval tells the assignee, and when a role has no named people it tells every active user on that role. A reply or a status change tells the person who filed it. Signed-in company users who can handle complaints, and the current assignee, also get a live update. The person who just acted is left out.

- A reminder goes to the company owner while review is still Pending review. After approval it goes to the current assignee. When the complaint is escalated with nobody assigned, the reminder goes to the company owner. Escalation tells the CEO users when the complaint moves to the CEO role. Otherwise it tells the company. The previous assignee is included. Site Management is left out of this escalation notice.

| **Event**                | **Who is told**                                                                                                                                                     |
|--------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Filed                    | The company owner                                                                                                                                                   |
| Approved and assigned    | The assignee. For a role with no named people, every active user on that role                                                                                       |
| Reply or a status change | The person who filed it. Signed-in company users who can handle complaints, and the current assignee, also get a live update. The person who just acted is left out |
| Reminder                 | The company owner, while review is still Pending review. After approval, the current assignee. When it is escalated with nobody assigned, the company owner         |
| Escalated                | The CEO users, when the complaint moves to the CEO role. Otherwise the company. The previous assignee is included. Site Management is left out of this notice       |

- 

# **5. Reminders and escalation**

- A job runs every 30 minutes. It looks at complaints whose work is still Pending or In progress. The company sets two times, in minutes. The reminder default is 1,440, which is 24 hours. The escalation default is 2,880, which is 48 hours. Each value is from 5 to 10,080, and the reminder is shorter than the escalation.

- While review is Pending review, the company owner is reminded after the reminder time, counted from the last reminder or from the time the complaint was filed. This stage stays with the company owner. After approval, the assignee is reminded on the same interval. If review is still Approved, the complaint has never been escalated, and the last assignment or approval is older than the escalation time, review becomes Escalated.

- Escalation goes to the CEO role when that role exists, is active, can open the complaint list and reply, and has at least one active user. The earlier assignment is cleared and the CEO role becomes the assignee. When there is no such CEO, the assignment is cleared and the complaint sits with the company owner. If a CEO user is added later, the same job moves that company-held complaint onto the CEO role.

| **Review**                                                | **What happens**                                                                                                                                                   |
|-----------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Pending review                                            | The company owner is reminded after the reminder time, counted from the last reminder or from filing. The complaint stays with the company owner.                  |
| Approved, and an active CEO role can list and reply       | After the escalation wait from the last assignment or approval, review becomes Escalated. The earlier assignment is cleared and the CEO role becomes the assignee. |
| Approved, and no such CEO                                 | The assignment is cleared. The complaint sits with the company owner.                                                                                              |
| Escalated with no assignee, and a CEO user is added later | The same job moves that company-held complaint onto the CEO role.                                                                                                  |

- 

# **6. What each panel sees**

- The list is newest first. It can be filtered by work status, review status, priority, a search on the subject and description, a site, and a start and end date. Dates use the company timezone. Anyone who can open a complaint can open its detail and its history. Excel and PDF use the same filters. The company owner, company staff who can open the list, and a site supervisor can export. The menu badge counts complaints whose work is still Pending. An escalated complaint that is not resolved or closed stays on the badge.

- The company panel uses the web menu Complain, with Employee, Site Management, and Site Supervisor. The same three lists are on the company mobile app. The company owner always sees every complaint for that company. Company staff see the menu when the role includes the complaint list permission, and the list is the complaints assigned to their role, or to them by name, after approval. Opening one complaint needs the view permission. They reply when the role includes reply. The owner approves. They can export.

- The Site Management panel uses the web menu Complain, with Site Management, Site Supervisor, and Employee. Site Management is the complaints this site filed. The other two lists are complaints assigned to this site after approval. This panel files, edits, and deletes its own complaint while review is Pending review. It replies on a complaint assigned to it. It does not approve. Export of the complaints it filed is not on this panel.

- A Site Supervisor uses the mobile app. The menu has their own complaints and the employee complaints assigned to them. The small web menu does not include Complain. They file, edit, and delete their own complaint while review is Pending review. They reply on an employee complaint assigned to them. They can export.

- An Employee uses the mobile app. One list shows their own complaints. They file, and they edit or delete while review is Pending review. They read the replies. Reply, approve, and assign stay with the people the complaint was given to.

| **Panel**       | **Lists**                                                                         | **Can do**                                                                                                                                                                                | **Cannot**                                                            |
|-----------------|-----------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------|
| Company         | Employee, Site Management, and Site Supervisor, on web and the company mobile app | The owner sees every complaint, approves, and can export. Staff with the list permission see complaints assigned to their role or to them by name, and reply when the role includes reply | Staff do not approve. Staff see a complaint only after it is assigned |
| Site Management | Own filings, plus Site Supervisor and Employee complaints assigned to this site   | File, edit, and delete its own complaint while review is Pending review. Reply on a complaint assigned to it                                                                              | Approve. Export of the complaints it filed                            |
| Site Supervisor | Own complaints, and employee complaints assigned to them. Mobile app only         | File, edit, and delete while review is Pending review. Reply on an assigned employee complaint. Export                                                                                    | Approve. The small web menu has no Complain item                      |
| Employee        | Own complaints. Mobile app only                                                   | File, edit, and delete while review is Pending review. Read the replies                                                                                                                   | Reply, approve, or assign                                             |

**Incident Report Summary**

An incident report is a written record of something that happened on a site. A Guard, a Site Supervisor, or Site Management files it once. The company then assigns the investigation and can record a company response. The site can record a site response. The report keeps both responses, the files attached to them, and a history of who it was assigned to.

There is no payroll effect, and no link to attendance or penalties. Closing a report does not delete it. It stays in the list and in export. Only the person who filed it can edit or delete it, and only while both the site status and the company status are still pending. The Admin, a Sub Admin, the company owner, and company staff cannot file a report. They read it, assign it, and respond.

# **1. Who can file a report**

A Guard files from the mobile app. Check-in is not required. The report is stored on the guard's company and the guard's assigned site. A Site Supervisor files from the mobile app, on the Site Supervisor list. The small web menu does not include incident reports. Check-in is not required. If the supervisor is assigned to one site, that site is stored. If the supervisor is assigned to more than one site, they must choose the site before the report can be saved. The phone stores the current location when the device can provide it.

Site Management files from the site web panel, using Add Report on the Site Management list. The report is tied to that site account. Check-in is not required. A second save from the same person is blocked while the first save is still in progress.

| **Filer**       | **Where**                                                                        | **Site stored**                                                              | **Also stored**                                                       | **First notice**                                        |
|-----------------|----------------------------------------------------------------------------------|------------------------------------------------------------------------------|-----------------------------------------------------------------------|---------------------------------------------------------|
| Guard           | Mobile app. Check-in is not required                                             | The guard's assigned site                                                    | The guard, and the phone location when the device can provide it      | Company owner. Site Management is not told at this step |
| Site Supervisor | Mobile app. The small web menu has no incident reports. Check-in is not required | The only assigned site, or the site they choose when they have more than one | The supervisor, and the phone location when the device can provide it | Company owner                                           |
| Site Management | Site web panel, Add Report. Check-in is not required                             | That site account                                                            | —                                                                     | Company owner                                           |

# **2. What is saved on the report**

The type is required. It must be an active incident type from the Admin catalog. A turned-off type cannot be chosen for a new report. Subject and description are both required. The subject is 2 to 200 characters. The description is at least 5 characters. Files are optional, up to 5 files. Each file is a JPEG, PNG, WebP, or PDF, and each file is at most 5 MB.

On the mobile app, the phone location is stored when the device can provide it. The site web form does not ask for an address. The report keeps the company, the site, the site supervisor when one filed it, the guard when a guard filed it, and the user who created the report. The list later splits reports by who filed them: Employee, Site Management, or Site Supervisor.

| **Kept on the report** | **Detail**                                                                                                            |
|------------------------|-----------------------------------------------------------------------------------------------------------------------|
| Type                   | Required. An active type from the Admin catalog. A turned-off type cannot be chosen for a new report                  |
| Subject                | Required. 2 to 200 characters                                                                                         |
| Description            | Required. At least 5 characters                                                                                       |
| Files                  | Optional. Up to 5 files. JPEG, PNG, WebP, or PDF. Each file at most 5 MB                                              |
| Place                  | On the mobile app, the phone location when the device can provide it. The site web form does not ask for an address   |
| People                 | Company, site, site supervisor when one filed it, guard when a guard filed it, and the user who created it            |
| Statuses               | Company status and site status. Both start as pending                                                                 |
| Responses              | Each company response and each site response, with their files                                                        |
| Assignment history     | Who assigned it, who received it, who had it before, the note, and whether it was the first assignment or a later one |

# **3. Incident types**

Admin owns the catalog. It is one list for every company. A company cannot add a type of its own. The first time the type list is opened and it is empty, four types are created: Theft, Injury, Fire, and Other. Each title is stored in English, Hindi, Arabic, and Urdu. The English title cannot be repeated.

The Admin panel uses the web menu Masters, then Incident Types. The Admin always sees it. A Sub Admin sees it only when the role includes the incident type list. Adding a type needs the add permission. Editing a title, or turning a type on or off, needs the update permission. A type can be turned off only when no report still uses it. A turned-off type does not appear when someone files a new report. A report that already uses it still shows that type. There is no delete. Turning a type off is the way to retire it.

| **Rule**               | **Detail**                                                                                                                       |
|------------------------|----------------------------------------------------------------------------------------------------------------------------------|
| Owner                  | Admin. One catalog for every company. A company cannot add a type of its own                                                     |
| First list             | Theft, Injury, Fire, and Other, when the list is opened and it is empty                                                          |
| Languages              | English, Hindi, Arabic, and Urdu. The English title cannot be repeated                                                           |
| Who sees it            | Admin always. A Sub Admin only with the incident type list permission                                                            |
| Add                    | Needs the add permission                                                                                                         |
| Edit or turn on or off | Needs the update permission                                                                                                      |
| Turn off               | Allowed only when no report still uses that type. A turned-off type is hidden on a new report. An existing report still shows it |
| Delete                 | There is no delete. Turning a type off retires it                                                                                |

# **4. How a report moves**

Each report has two statuses. Both start as pending. The company status and the site status use the same three values: pending, under investigation, and close. The list filter, the menu badge, and export use the company status. The site status changes only when the site writes a site response. It does not change the company status.

When the report is filed, nobody is assigned yet. A site response is optional. A Site Supervisor adds it from the mobile app on a report for their site, and it updates the site status only. The company assigns the report to a company role or to Site Management. Assignment does not by itself change the status. It stays pending until someone writes a response that sets under investigation or close.

The company, or the person the report was assigned to, sets the company status to under investigation or close and writes a note. Close on the company status is final. No further company response can be added. No further site response can be added. The report stays in the list. Under investigation does not lock the report. Another response can still move it to close, or update the note, until it is closed.

| **Step**         | **Company status**                     | **Site status**              | **What changes**                                                                                   |
|------------------|----------------------------------------|------------------------------|----------------------------------------------------------------------------------------------------|
| Filed            | Pending                                | Pending                      | Nobody is assigned yet                                                                             |
| Site response    | Unchanged                              | Under investigation or close | A Site Supervisor writes it on a report for their site. The company status stays as it was         |
| Assigned         | Stays pending until a response sets it | Unchanged                    | The company assigns a company role or Site Management. Assignment alone does not change the status |
| Company response | Under investigation or close           | Unchanged                    | The company, or the assignee, writes a note and sets the company status                            |
| Close            | Close is final                         | No further site response     | The report stays in the list. Under investigation can still be updated until close                 |

# **5. Site response and company response**

A response is a status, a written note of at least 2 characters, and optional files. Each new response is kept. Earlier responses stay on the report. The screens offer under investigation and close. Pending is the starting state, not a choice on the response form. A response cannot be added or changed after the company status is close.

A Site Supervisor can add a site response from the mobile app, on a report for a site they are assigned to. It updates the site status only, and it is blocked once the company status is close. The company owner, and the guard when the report has a guard, are notified. Site Management does not write this site-status response from the web panel. When a report is assigned to them, they write the company response instead.

The company owner can add a company response while the report is not assigned. Company staff need the add and edit response permission, and can add it when the report is assigned to them. Once the report is assigned to a company role, only that assignee writes the company response. On the company web list, the response button is hidden while the report is assigned to Site Management. That site writes the response instead, and it is stored as the company response for that assignment. Site Management on the report, the site supervisor stored on the report, and the guard stored on the report are notified.

| **Response**                                  | **Who writes it**                                                                   | **What it updates**                                                                   | **Who is told**                                                                               |
|-----------------------------------------------|-------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------|
| Site response                                 | A Site Supervisor, from the mobile app, on a report for a site they are assigned to | Site status only. Blocked once the company status is close                            | Company owner, and the guard stored on the report                                             |
| Company response, not yet assigned            | The company owner                                                                   | Company status, to under investigation or close, plus a note of at least 2 characters | Site Management, the site supervisor stored on the report, and the guard stored on the report |
| Company response, assigned to a company role  | Only that assignee, and only with the add and edit response permission              | Company status and the note. Earlier responses stay on the report                     | Site Management, the site supervisor stored on the report, and the guard stored on the report |
| Company response, assigned to Site Management | That site. The company web response button is hidden                                | Stored as the company response for that assignment                                    | Site Management, the site supervisor stored on the report, and the guard stored on the report |

# **6. Assignment**

Only the company assigns a report. The company owner can always assign. Company staff need the assign permission. Admin and Sub Admin do not assign reports. A Guard cannot assign a report. On the company web list, Assign is shown while the report has no assignee and the company has not closed it.

For a company role, the company picks a role that is allowed to work incident reports, then picks one or more active people on that role. If no person is picked, everyone active on that role is assigned. Each of them is notified. An optional note is stored with the assignment. For Site Management, the report goes to the Site Management account of the site on the report. A report that Site Management filed cannot be assigned back to Site Management. The pending count for that report leaves the company menu and shows on that Site Management panel.

Each assignment is kept in history: who assigned it, who received it, who had it before, the note, and whether it was the first assignment or a later one. The company owner can open that history. Company staff need the history permission. Site Management and a Site Supervisor can open it. A Guard cannot. Assigning the report again replaces the current assignee. The earlier assignee stays in the history.

| **Assignment**  | **Who can assign**                                         | **Who receives it**                                                               | **Refused when**                                 |
|-----------------|------------------------------------------------------------|-----------------------------------------------------------------------------------|--------------------------------------------------|
| Company role    | Company owner, or company staff with the assign permission | The named active people, or everyone active on that role when no person is picked | The role is not allowed to work incident reports |
| Site Management | Same company users                                         | The Site Management account of the site on the report                             | The report was filed by Site Management          |

# **7. Reminder and automatic removal of the assignee**

The company sets two times on company settings, in minutes. The screen labels them Incident Report Reminder and Incident Report Escalation. The reminder must be shorter than the escalation time. The reminder is at least 15 minutes and at most 10,080 minutes, which is 7 days. The escalation time is at least 60 minutes and at most 10,080 minutes. If the company has not set them, the reminder is 1,440 minutes, which is 24 hours, and the escalation time is 2,880 minutes, which is 48 hours.

A background job checks this every 30 minutes. It looks only at reports that still have an assignee and whose company status is still pending. Once the company status is under investigation or close, no reminder is sent and the assignee is not removed. A site response by itself does not stop the reminder.

After the reminder time with no company action, each assignee is notified to respond. The same wait starts again from that reminder. After the longer time with no company action, the assignee is removed. This is checked before the reminder. If both times have passed, only the removal happens. The company owner is told to assign the report again. Each previous assignee is told, except Site Management. The history records that the removal was automatic, with no person as the one who removed them. The company status stays pending.

| **Wait**                                       | **What happens**                                                                                                                                                                                                                                   |
|------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Reminder time, company status still pending    | Each assignee is told to respond. The same wait starts again from that reminder                                                                                                                                                                    |
| Escalation time, company status still pending  | The assignee is removed. This is checked before the reminder. If both times have passed, only the removal happens. The company owner is told to assign it again. Previous assignees are told, except Site Management. Company status stays pending |
| Company status is under investigation or close | No reminder is sent and the assignee is not removed                                                                                                                                                                                                |
| Site response only                             | The reminder continues. A site response does not stop it                                                                                                                                                                                           |

# **8. Who is told**

The person who files a report is not notified about their own report. These notices go to the company owner, not to every company staff user, unless that staff user is the assignee.

| **Event**                                     | **Who is told**                                                                               |
|-----------------------------------------------|-----------------------------------------------------------------------------------------------|
| A guard files it                              | The company owner. Site Management is not told at this step                                   |
| Site Management or a Site Supervisor files it | The company owner                                                                             |
| Assignment                                    | Each person it is assigned to                                                                 |
| Company response                              | Site Management, the site supervisor stored on the report, and the guard stored on the report |
| Site response                                 | The company owner, and the guard stored on the report                                         |
| Reminder                                      | The current assignees                                                                         |
| Automatic removal                             | The company owner, to assign it again. The previous assignees, except Site Management         |

# **9. What each panel sees**

Lists are newest first. They can be searched by subject or description, filtered by company status (pending, under investigation, or close), and filtered by a start date and an end date. Employee lists can also filter by employee. On the company panel, the Site Management list and the Site Supervisor list can filter by site, and the Site Supervisor list can filter by supervisor. Anyone who can open a list can open one report.

Export to Excel or PDF uses the same filters and is offered when the list has at least one report. The file includes subject, type, description, who it is assigned to, when it was filed, and the company status. Employee exports also include the employee name and the site status. Company exports of site reports include the site. A site user's own export leaves the site name column out. The menu badge counts reports whose company status is still pending. It is split into Employee, Site Management, and Site Supervisor.

The Admin panel uses the web menu Masters, then Incident Types. The Admin does not see the incident report lists. A Sub Admin sees types only with the list permission. They cannot file, assign, or respond to a report.

The company panel uses the web menu Incident Reports, with Employee, Site Management, and Site Supervisor. The company owner sees the same three lists on the mobile app. The company owner always sees every report of that company. Company staff see the menu only with the incident report list permission, and the list shows the reports assigned to that person. They can assign when the role includes assign, open history when the role includes history, and write a company response when the role includes add and edit response. They cannot file a report. The company owner's menu badge counts pending reports that are not assigned to Site Management. A company staff badge counts only reports assigned to that person and still pending. Export from company staff downloads that company's reports for the chosen list, not only the rows assigned to that person.

The Site Management panel uses the web menu Incident Reports, with the same three lists. This panel can file a report on its own list. It can edit or delete only its own reports, and only while both statuses are still pending. The Employee list and the Site Supervisor list on this panel are for reading. A response is available on a report the company assigned to this site, until the company closes it. The badge on its own list counts its pending reports. The badges on the employee and supervisor lists count only reports the company has assigned to this site, that are still pending, and that this site has not yet answered. This panel cannot assign a report.

A Site Supervisor uses the mobile app. The small web menu does not include incident reports. The phone has an Employee list and a Site Supervisor list. They can file, edit, and delete their own report on the supervisor list, while both statuses are still pending. They can add a site response on reports for their sites until the company closes the report. They can read assignment history on the employee list. They cannot assign a report. The list is reports they are recorded on and reports on the sites they are assigned to.

A Guard uses the mobile app. They can file, edit, and delete their own report while both statuses are still pending. The list is their own reports. They cannot assign a report, open assignment history, or write the company or site response. They can export their own reports.

| **Panel**       | **Lists**                                                                                                    | **Can do**                                                                                                                                                                                                           | **Cannot**                                                             |
|-----------------|--------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|
| Admin           | Incident Types under Masters. No report lists                                                                | The Admin always sees types. A Sub Admin sees types with the list permission                                                                                                                                         | File, assign, or respond to a report                                   |
| Company         | Employee, Site Management, and Site Supervisor, on web. The owner also has the three lists on the mobile app | The owner sees every report. Staff with the list permission see reports assigned to them. Assign, history, and company response follow those permissions. Staff export downloads the company's reports for that list | File a report                                                          |
| Site Management | The same three lists                                                                                         | File on its own list. Edit or delete its own report while both statuses are pending. Respond on a report assigned to this site until the company closes it                                                           | Assign a report                                                        |
| Site Supervisor | Employee and Site Supervisor, on the mobile app                                                              | File, edit, and delete their own report while both statuses are pending. Add a site response until the company closes the report. Read assignment history on the employee list                                       | Assign a report. The small web menu has no incident reports            |
| Guard           | Own reports, on the mobile app                                                                               | File, edit, and delete their own report while both statuses are pending. Export their own reports                                                                                                                    | Assign, open assignment history, or write the company or site response |

# **10. Edit and delete**

Only the person who filed the report can change it or remove it. The company, a company role, and a different site user cannot. Edit and delete are allowed only while the latest company action and the latest site action are still pending. As soon as either side records under investigation or close, the report can no longer be edited or deleted.

Delete hides the report and its files. It does not erase the row. A hidden report does not appear in the list, the badge, or export.

| **Action** | **Who**                      | **While**                                                     | **Result**                                                                                                                              |
|------------|------------------------------|---------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------|
| Edit       | Only the person who filed it | Both the company status and the site status are still pending | Subject, description, and the rest of the filing can be changed. After either side records under investigation or close, edit is closed |
| Delete     | Only the person who filed it | Both statuses are still pending                               | The report and its files are hidden. The row is kept. It leaves the list, the badge, and export                                         |

**Visitor Summary**

A visitor record is the gate register for one person who came to a site. A guard creates it from the mobile app while checked in. Company, company staff, Site Management, Site Supervisor, and Guard then open the same record from their own screen, limited to what that person is allowed to see.

It stores who came, who registered them, which site, identity, purpose, vehicles if any, a pass, the check-in time, and later the check-out and each scan. There is no approve or reject step and no payroll effect. Closing a screen does not delete the record. A delete hides it from the list, the detail, the pass page, and export. After check-out the record cannot be changed, and the pass cannot be scanned again.

# **1. Who can register a visitor**

Only a Guard can register a visitor. Registration is from the mobile app, and only after check-in. The guard must also have an active schedule for today. The site stored on the record is the site of that schedule. Home and the profile menu both open the visitor list. Add is refused when the guard is not checked in, or when there is no running schedule with a site.

The Admin, a Sub Admin, the company owner, company staff, Site Management, and a Site Supervisor cannot register a visitor. They only read it, and some of them can delete it.

| **Person**          | **Register**                                                                   | **Read**                                                            | **Also**                                                                                |
|---------------------|--------------------------------------------------------------------------------|---------------------------------------------------------------------|-----------------------------------------------------------------------------------------|
| Guard               | Yes, after check-in on today's schedule. The site is the site of that schedule | Visitors this guard registered, and visitors this guard has scanned | Edit until check-out, scan at the checked-in site, and delete a visitor they registered |
| Company             | No                                                                             | Visitors registered by that company's guards                        | Delete when the role includes visitor delete. Open details and export                   |
| Site Management     | No                                                                             | That site only                                                      | Open details and export                                                                 |
| Site Supervisor     | No                                                                             | Visitors for the sites this supervisor is assigned to               | Open details and export. The phone list does not show delete                            |
| Admin and Sub Admin | No                                                                             | Visitors is not on this panel                                       | —                                                                                       |

# **2. What is saved on the record**

The visitor name is required, 2 to 255 characters, letters and spaces. Mobile and email are each optional, but at least one of them is required. Mobile must be a valid phone number. Email must be a valid email address. A civil ID or a passport number is required, and both may be stored. A civil ID is 12 digits. A passport number is 7 to 10 letters and numbers. When a civil ID is entered, 1 or 2 photos of that document are required. When a passport number is entered, 1 or 2 photos of that document are required. Photos come from the camera or the gallery.

Purpose is Visitor, Meeting, Delivery, Interview, Maintenance, or Other. Other requires a reason of 2 to 255 characters. If the purpose is later changed away from Other, the reason is cleared. Notes are required, 2 to 255 characters.

A vehicle is optional. If the visitor has a vehicle, each vehicle needs a number and a photo. The number is 2 to 50 characters and may use letters, numbers, spaces, and hyphens. The same number cannot be entered twice on one record. Turning vehicles off removes the numbers and the photos.

The company is the guard's company. The site is the Site Management account on the guard's schedule. The guard who registered the visitor is stored on the record. A pass id is created when the record is saved. It starts with VS, then the date, then a short code, for example VS-261102-A1B2C3. Check-in is the time the record is saved. Check-out stays empty until a guard sets it while editing.

| **Kept on the record** | **Detail**                                                                                                                                                                                                               |
|------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Name                   | Required. 2 to 255 characters, letters and spaces                                                                                                                                                                        |
| Mobile and email       | Each is optional. At least one is required. Mobile is a valid phone number. Email is a valid email address                                                                                                               |
| Identity               | A civil ID or a passport number is required, and both may be stored. Civil ID is 12 digits. Passport is 7 to 10 letters and numbers                                                                                      |
| Identity photos        | 1 or 2 photos for each document that was entered. Camera or gallery                                                                                                                                                      |
| Purpose                | Visitor, Meeting, Delivery, Interview, Maintenance, or Other. Other needs a reason of 2 to 255 characters. Changing away from Other clears the reason                                                                    |
| Notes                  | Required. 2 to 255 characters                                                                                                                                                                                            |
| Vehicle                | Optional. Each vehicle needs a number and a photo. Number is 2 to 50 characters, letters, numbers, spaces, and hyphens. The same number cannot be entered twice. Turning vehicles off removes the numbers and the photos |
| Site and people        | The guard's company, the Site Management account on the guard's schedule, and the guard who registered the visitor                                                                                                       |
| Pass                   | Created on save. Starts with VS, then the date, then a short code, for example VS-261102-A1B2C3                                                                                                                          |
| Times                  | Check-in is the time the record is saved. Check-out stays empty until a guard sets it while editing                                                                                                                      |

# **3. Check-out, scan, and the public pass**

A guard can change the record only while it has no check-out, and only while that guard is checked in today on an active schedule at the same site. On edit, check-in and check-out can both be changed. Check-in must be before or the same as check-out. Once check-out is saved, the record is locked and a later scan is refused.

A guard scans the pass from the visitor list on the phone. The guard must be checked in on an active schedule at that visitor's site. The visitor must not already be checked out. The guard types where the scan happened, 2 to 100 characters. Each scan is kept: who scanned, the place they typed, and the time. Scans are newest first. A scan does not check the visitor out.

The detail screen and the public page show a QR code of the pass id. The code can be downloaded as a picture. The public page needs no login. The address is the language, then visitor-pass, then the pass id. It shows the name, email, purpose, site, mobile, notes, check-in, check-out, vehicles and their photos, and whether the pass is still active. It does not show the civil ID, the passport number, or the identity photos. The pass is marked expired once the current time is after check-out. Until check-out it stays active.

| **Action**  | **Who**                                                         | **Rule**                                                                                                                                                                                                                                             |
|-------------|-----------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Edit        | A guard checked in today on an active schedule at the same site | Allowed only while there is no check-out. Check-in and check-out can both be changed. Check-in must be before or the same as check-out. After check-out the record is locked                                                                         |
| Scan        | A guard checked in on an active schedule at that visitor's site | The visitor must not already be checked out. The guard types where the scan happened, 2 to 100 characters. Each scan keeps who scanned, the place, and the time. A scan does not check the visitor out                                               |
| Public pass | Anyone with the pass address. No login                          | Shows name, email, purpose, site, mobile, notes, check-in, check-out, vehicles and their photos, and whether the pass is still active. Civil ID, passport number, and identity photos stay off this page. Expired after check-out. Active until then |

# **4. What each panel sees**

The list is newest first. Search matches the name, mobile, vehicle number, civil ID, passport number, and notes. A start date and an end date are used together and filter by check-in. Anyone who can open the list can open one record and can read its scan history. Excel and PDF use the same search and the same date filter, in the company time zone. The file includes the pass id, name, mobile, email, purpose, employee, site, check-in, check-out, civil ID, passport number, and vehicle numbers. If nothing matches, the export is refused. On the web, the detail shows the profile, the identity photos, the vehicles, the QR code, and the scan history.

Visitors is not on the Admin panel. A Sub Admin does not see it either. The company panel uses the web menu Visitors, and Visitors on the mobile app. The company owner always sees it. Company staff see the list only when the role includes the visitor list permission. They can delete only when the role also includes the visitor delete permission. The list is visitors registered by that company's guards. The web list can be filtered by site and by employee. A company staff user sees the site filter only with the site list permission, and the employee filter only with the employee list permission. They can open details and export. They cannot register a visitor, edit one, or scan a pass. The web dashboard does not show a visitor card.

The Site Management panel uses the web menu Visitors. The list is that site only. This panel can open details and export. It cannot register, edit, scan, or delete. The site filter is hidden because the list is already that site. The dashboard shows the total visitors for the site and how many were registered today.

A Site Supervisor uses the mobile app. The profile menu and the home card open the list. The list is visitors for the sites this supervisor is assigned to. They can open details and export. They cannot register, edit, or scan. The phone list does not show delete. The small web menu does not include Visitors.

A Guard uses the mobile app. Register is allowed only after check-in on today's schedule. The list is visitors this guard registered, and visitors this guard has scanned. They can edit a visitor at their site until check-out is saved. They can delete a visitor they registered. Delete of a visitor they only scanned is refused. They can scan a pass for a visitor at the site where they are checked in. The phone list does not export. If the guard's account is deleted, the visitor records that guard registered are removed with it.

| **Panel**       | **List**                                                                                                     | **Can do**                                                                                                                                                                                                                            | **Cannot**                                                                                       |
|-----------------|--------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------|
| Admin           | Visitors is not on this panel                                                                                | —                                                                                                                                                                                                                                     | A Sub Admin does not see it either                                                               |
| Company         | Visitors registered by that company's guards. Web and the company mobile app. Filter by site and by employee | The owner always sees it. Staff need the visitor list permission. Delete needs the visitor delete permission. Open details and export. Site filter needs the site list permission. Employee filter needs the employee list permission | Register, edit, or scan. The web dashboard has no visitor card                                   |
| Site Management | That site only                                                                                               | Open details and export. The dashboard shows the total visitors for the site and how many were registered today                                                                                                                       | Register, edit, scan, or delete. The site filter is hidden                                       |
| Site Supervisor | Visitors for the sites this supervisor is assigned to. Mobile app, from the profile menu and the home card   | Open details and export                                                                                                                                                                                                               | Register, edit, or scan. The phone list does not show delete. The small web menu has no Visitors |
| Guard           | Visitors this guard registered, and visitors this guard has scanned                                          | Register after check-in on today's schedule. Edit at their site until check-out. Delete a visitor they registered. Scan at the site where they are checked in                                                                         | Export from the phone list. Delete a visitor they only scanned                                   |

**Notes Summary**

A note is a written record saved by the person who creates it. It is stored once. Admin, Company, Site Management, Site Supervisor, and Guard then open notes from their own screen, limited to what that person is allowed to see. It stores a title, a description, a date, who created it, the company and site when those apply, and optional files.

There is no approve or reject step, no notification, and no payroll effect. Closing a screen does not delete the note. It stays until the person who created it deletes it. Delete hides the note and its files. They drop out of every list.

This is not an SOS, a complaint, a task note, a payroll note, or the note field on an employee or supervisor profile. Those stay on their own screens. A person adds a note only on their own list. The Employee, Site Management, and Site Supervisor lists on a higher panel are for reading. The add button is not on those lists.

# **1. Who can add a note**

A Guard adds a note from the mobile app, on Mark or Note. The note is stored on that guard, with the guard's company and the guard's site at the time it is saved. A Site Supervisor adds a note from the mobile app, on Notes, and only on the Site Supervisor tab. The note is stored on that supervisor and that company. If the phone sends a site, it must be a site the supervisor is assigned to. If no site is sent, the first assigned site is stored. A site they are not assigned to is refused.

Site Management adds a note from the site web panel, on Notes, Site Management. The note is stored on that site account and that company. The company owner and company staff add a note from the company web panel on Notes, Company, and from the mobile app on the Company tab. The note is stored on that company. A company staff note is listed with the company owner's notes.

Admin and Sub Admin add a note from the admin web panel, on Notes, Admin. The note is stored on that admin account. It is not tied to a company or a site. An Admin note and a Sub Admin note are stored as different creator types.

| **Creator**         | **Where**                                                         | **Stored on**                                                                                        | **Site**                                                                                                                  |
|---------------------|-------------------------------------------------------------------|------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------|
| Guard               | Mobile app, Mark or Note                                          | That guard, the guard's company, and the guard's site at the time it is saved                        | The guard's site                                                                                                          |
| Site Supervisor     | Mobile app, Notes, Site Supervisor tab only                       | That supervisor and that company                                                                     | A sent site must be one they are assigned to. If none is sent, the first assigned site is stored. Another site is refused |
| Site Management     | Site web panel, Notes, Site Management                            | That site account and that company                                                                   | That site                                                                                                                 |
| Company             | Company web panel, Notes, Company, and the mobile app Company tab | That company. A company staff note is listed with the company owner's notes                          | —                                                                                                                         |
| Admin and Sub Admin | Admin web panel, Notes, Admin                                     | That admin account. Not tied to a company or a site. Admin and Sub Admin are different creator types | —                                                                                                                         |

# **2. What is saved on the note**

The title is required. On the web it is 2 to 200 characters. On Mark or Note it is at least 2 characters and at most 500. The server accepts 1 to 255 characters. The description is required on every screen. On the web it is 5 to 2000 characters. On Mark or Note it is at most 500 characters. On the company and supervisor phone form it cannot be empty. The server accepts a note with no description if a client omits it.

Mark or Note asks for a date, and it cannot be in the future. The web form does not ask for a date, and the company and supervisor phone form sends the current time on a new note. If a date is sent and a company is known, it is stored in that company's attendance timezone. If no date is sent, the time of saving is stored.

Files are optional, except on Mark or Note, which has no files. The allowed types are PNG, JPG, JPEG, WEBP, and PDF. Up to 5 files. On the web each file is at most 5 MB. On the phone each file is at most 30 MB. Files are stored with the note and can be opened from it. The creator is the signed-in user and that user's type. Edit and delete later check this person, not the company or the site.

| **Kept on the note** | **Detail**                                                                                                                                                                                                                                                                                             |
|----------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                | Required. Web: 2 to 200 characters. Mark or Note: at least 2 and at most 500. The server accepts 1 to 255                                                                                                                                                                                              |
| Description          | Required on every screen. Web: 5 to 2000 characters. Mark or Note: at most 500. The company and supervisor phone form cannot be empty. The server accepts a note with no description if a client omits it                                                                                              |
| Date                 | Mark or Note asks for a date and it cannot be in the future. The web form does not ask. The company and supervisor phone form sends the current time on a new note. A sent date is stored in the company attendance timezone when a company is known. If no date is sent, the time of saving is stored |
| Files                | Optional, except Mark or Note, which has no files. PNG, JPG, JPEG, WEBP, and PDF. Up to 5. Web: 5 MB each. Phone: 30 MB each                                                                                                                                                                           |
| Creator              | The signed-in user and that user's type. Edit and delete check this person                                                                                                                                                                                                                             |
| Company and site     | Stored when they apply. An Admin note is not tied to a company or a site                                                                                                                                                                                                                               |

# **3. Who can change or delete a note**

Only the person who created the note can edit or delete it. Edit changes the title, the description, the date when one is sent, and the files. A file left off the new list is removed. Sending an empty file list removes every file. Anyone else who can open the note can read it. They do not get edit or delete, and the server refuses the change.

On the web, edit and delete are shown only on a note the signed-in user created. On the phone, an Admin or a Sub Admin is also shown those buttons on other people's notes. The server still allows the change only for the creator. Delete hides the note and its files. They drop out of every list.

| **Action** | **Who**                       | **What it does**                                                                                                                                             |
|------------|-------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Edit       | Only the creator              | Changes the title, the description, the date when one is sent, and the files. A file left off the new list is removed. An empty file list removes every file |
| Delete     | Only the creator              | Hides the note and its files. They drop out of every list                                                                                                    |
| Read       | Anyone who can open that list | Opens the note. The server refuses a change from anyone who did not create it                                                                                |

# **4. What each panel sees**

The list is newest first. Search matches the title and the description, and it ignores letter case. The web list is 10 notes per page. Opening a note shows the name for that list, the title, the description, the created time in the company timezone, and the files. There is no Excel or PDF export and no live dashboard card.

The Admin panel uses the web menu Notes. The Admin page is there for the Admin and every Sub Admin. Company, Site Management, Site Supervisor, and Employee are there for the Admin, and for a Sub Admin only when the role includes the notes list permission. Those four lists are every company, limited to that creator type. The Company list includes company staff notes. Add, edit, and delete are on the Admin page, and only for the signed-in user's own notes. The Admin page lists notes created by an Admin. A note saved by a Sub Admin is stored as a Sub Admin note, so it does not appear on that page. There is no Sub Admin page on the web.

The company panel uses the web menu Notes, and Notes on the mobile app. The company owner sees Company, Site Management, Site Supervisor, and Employee. Company staff always see Company. They see the other three only when the role includes the notes list permission. The list is that company only. Add, edit, and delete are on the Company page, and on the phone only on the Company tab, and only for their own notes. Opening a site and then Notes shows that site only: Site Management, Site Supervisor, and Employee. On the phone, Site Management and Site Supervisor can be filtered by site, and Employee can be filtered by employee.

The Site Management panel uses the web menu Notes. Three pages: Site Management, Site Supervisor, and Employee. The list is that site. Add, edit, and delete are on the Site Management page, and only for their own notes. The site name column is hidden there, because every row is that site. Site Supervisor notes are notes tagged to this site, and notes created by a supervisor assigned to this site even when the note was tagged to another of that supervisor's sites. Employee notes are notes the guard saved while this site was on the note. This panel has no mobile Notes menu.

A Site Supervisor uses the mobile app. Notes is on the phone. The web menu does not include Notes. Two tabs: their own notes, and Employee notes for sites they are assigned to. They can add, edit, and delete on their own tab. They can read employee notes. They cannot see company, Site Management, or Admin notes. If they have no assigned site, the employee list is empty. A site filter is accepted only for an assigned site.

A Guard uses the mobile app, on Mark or Note. The list is their own notes. They can add, edit, and delete those notes. They do not see company, site, supervisor, or another guard's notes. The web panel does not include Notes for a guard.

| **Panel**       | **Lists**                                                                                                                                                                                                          | **Can add, edit, and delete**                                                                                                                                     | **Read only**                                                                                                                                                                          |
|-----------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Admin           | Admin page for the Admin and every Sub Admin. Company, Site Management, Site Supervisor, and Employee for the Admin, and for a Sub Admin with the notes list permission. Every company, one creator type at a time | On the Admin page, and only their own notes. A Sub Admin note does not appear on the Admin page. There is no Sub Admin page                                       | The other four lists, including company staff notes on the Company list                                                                                                                |
| Company         | Company, Site Management, Site Supervisor, and Employee. That company only. Web and the mobile app. A site opened from the company shows that site only                                                            | On the Company page, and on the phone only on the Company tab, and only their own notes. Staff always see Company. The other three need the notes list permission | Site Management, Site Supervisor, and Employee. On the phone those can be filtered by site, and Employee by employee                                                                   |
| Site Management | Site Management, Site Supervisor, and Employee. That site. Web only                                                                                                                                                | On the Site Management page, and only their own notes. The site name column is hidden                                                                             | Supervisor notes tagged to this site, and notes by a supervisor assigned to this site even when tagged to another of their sites. Employee notes saved while this site was on the note |
| Site Supervisor | Own notes, and Employee notes for assigned sites. Mobile app only                                                                                                                                                  | On their own tab                                                                                                                                                  | Employee notes. Company, Site Management, and Admin notes are not shown. No assigned site leaves the employee list empty                                                               |
| Guard           | Own notes, on Mark or Note. Mobile app only                                                                                                                                                                        | Their own notes                                                                                                                                                   | Company, site, supervisor, and another guard's notes are not shown                                                                                                                     |

# **5. How the lists are limited**

A higher role does not see every note in the system. Each list is cut by creator type, and then by company or site.

| **Panel**       | **What the list includes**                                                                                                              |
|-----------------|-----------------------------------------------------------------------------------------------------------------------------------------|
| Admin           | All companies, one creator type at a time. Admin notes are separate from Sub Admin notes. Company notes include company staff           |
| Company         | That company only. Admin notes are not in this list. A site opened from the company shows only notes for that site                      |
| Site Management | That site. Supervisor notes also include supervisors assigned to the site. Employee notes are the ones saved with this site on the note |
| Site Supervisor | Their own notes, plus employee notes on assigned sites. Company, Site Management, and Admin lists return nothing                        |
| Guard           | Only notes stored on that guard                                                                                                         |

# **Announcement**

An announcement is a notice stored once. Admin, Company, Site Management, Site Supervisor, and Guard then open that same notice from their own screen, limited to what that person is allowed to see. It stores a title and a description in English, Hindi, Arabic, and Urdu, who it is visible to, optional files, and whether it is active.

There is no approve or reject step and no payroll effect. Closing a screen does not delete the notice. Turning it off hides it from the people it was sent to. Deleting it removes it from every list, together with its files.

## **1. Who can create an announcement**

- **Admin.** From the web panel, on the Announcement screen. The Admin can add, edit, delete, and turn an announcement on or off.

- **Sub Admin.** From the same web screen, and only when the role includes the announcement list permission. Add, edit, delete, and status are separate permissions on that role.

- **Security Company.** From the company web panel, under Announcement, on Create Announcement. The same Create Announcement and My Announcement screens are in the mobile app, under Settings. The owner can always add, edit, delete, and turn status on or off.

- **Company Role.** From the company web panel. My Announcement is always in the menu. Create Announcement appears only when the role includes the announcement list permission. Add, edit, delete, and status are separate permissions. The phone settings do not include Announcement for Company Role.

Site Management, a Site Supervisor, and a Guard cannot create an announcement. They only receive it.

## **2. What is saved**

- **Title.** Required in English, Hindi, Arabic, and Urdu. Each title is 5 to 100 characters. Arabic and Urdu are entered right to left.

- **Description.** Required in the same four languages. It is rich text. The plain text of each language is 15 to 1000 characters. A list and the top bar show the signed-in language, and English when that language is empty.

- **Visible to.** One audience: Company, Site Management, Site Supervisor, or Guard. On the form, Guard is labeled Employee. The phone form used by the Security Company offers Company, Site Supervisor, and Guard.

- **Company audience.** Used only when Visible to is Company. An Admin or a Sub Admin can include Security Companys, one or more company roles, or both. All means every Company Role role. The Security Company must pick at least one role, or All, and the Security Company account is not part of that choice. On the web, Visible to and the company audience stay as they were saved. Title, description, and files can still be changed. On the phone, the Security Company can change the audience while editing.

- **Files.** Optional. On the web, up to 5 files, each up to 5 MB, as JPG, PNG, WEBP, or PDF. On the phone, up to 6 files, each up to 30 MB, in the same types.

- **Status and owner.** A new announcement is active. An Admin or Sub Admin announcement is stored with no company, so it can reach every company. A company announcement is stored on that company, with the person who created it.

## **3. Who receives it**

The people below are the audience. An Admin or Sub Admin announcement reaches every company. A company announcement reaches only that company. The person who created it does not get a push notice for their own announcement.

- **Company, sent by Admin or a Sub Admin.** Security Companys only when Send to Security Company is checked. Company Role when their role is selected. All includes every Company Role user, and Security Companys only when that checkbox is also checked.

- **Company, sent by the company.** Company Role of that company for the selected roles. All includes every Company Role user of that company. The Security Company account is left out of this audience.

- **Site Supervisor.** Every site supervisor when Admin or a Sub Admin sends it. Site supervisors of that company when the company sends it.

- **Guard.** Every guard when Admin or a Sub Admin sends it. Guards of that company when the company sends it. The form label is Employee.

- **Site Management.** An active announcement with this audience is listed on the Site Management announcement screen, from Admin or from that company. A push notice and the top bar are not sent for this audience.

## **4. Who is told when it changes**

Creating an announcement sends an in-app notice and a push. The notice names the sender and quotes the English title. A person who is signed in on the web also gets a live update. That update refreshes the list and can show an announcement pill in the top bar. Opening the pill shows the announcement. Dismissing the pill hides it for that browser session. The announcement stays in the list.

Editing sends a push only to people who were not already in the audience. People already included get the live update and do not get a second push. Turning it on or off, and deleting it, send the live update and do not send a push. The sender is included in the live update and is left out of the push.

An inactive announcement stays on Create Announcement and drops off My Announcement. A deleted announcement is removed from both lists, and its files are removed with it.

- **Security Company.** Can edit, turn off, or delete any announcement on that company’s create list.

- **Company Role.** With the edit permission, can edit announcements on that company’s create list. With the delete or status permission, can delete or turn off only an announcement they created.

- **Admin and Sub Admin.** Manage the announcements on the Admin create list. A Sub Admin can use only the actions included in the role.

## **5. What each panel sees**

Create Announcement is newest first. Search matches the English title and the English description. Visible to, and Active or Inactive, can filter it. The row can be opened with every language and the files. My Announcement is the same search, active announcements only, shown as cards, in the signed-in language.

- **Admin panel.** Web menu Announcement. The list is announcements created by Admin or a Sub Admin. There is no My Announcement list. The Admin can add, edit, delete, and change status.

- **Sub Admin.** The same web screen, when the role includes the announcement list permission. Add, edit, delete, and status follow their own permissions. Assigned announcements are not listed for a Sub Admin.

- **Company panel.** Web menu Announcement, with Create Announcement and My Announcement. Create Announcement is that company’s announcements. My Announcement is what was sent to this person. For the owner, that is an Admin or Sub Admin announcement marked for Security Companys. For staff, that is an announcement whose role matches them, from Admin or from their company. On the phone, both screens are under Settings for the owner. Company Role use the web panel.

- **Site Management.** Web menu Announcement. View only. The list is active announcements sent to Site Management, from Admin or from their company. The same view-only list is in the mobile app, under Settings, as My Announcements.

- **Site Supervisor.** The mobile app, under Settings, My Announcements. View only. The small web menu does not include Announcement. The list is active announcements sent to Site Supervisors, from Admin or from their company.

- **Guard.** The mobile app, under Settings, My Announcements. View only. The list is active announcements sent to guards, from Admin or from their company.

Opening the notice on the phone opens Create Announcement for the Security Company and Company Role, and My Announcements for Site Management, a Site Supervisor, and a Guard.

# **News**

A news item is a notice published once. Admin, Company, Site Management, Site Supervisor, and Guard then open it from their own screen, limited to what that person is allowed to see. It stores a title and a description in English, Hindi, Arabic, and Urdu, who it is for, who published it, optional files, and whether it is still active.

There is no approve or reject step and no payroll effect. There is no reply and no push notification. Closing a screen does not delete the item. It stays on the publisher’s list until someone deletes it. Readers see it only while it is active.

## **1. Who can publish news**

- **Admin.** From the admin web panel, on the News screen. The item is for every company.

- **Sub Admin.** From the admin web panel. The News menu appears only when the role includes the news list permission. Adding, editing, deleting, and turning an item on or off are separate permissions on that role.

- **Security Company.** From the company web panel, and from the mobile app under Settings, News. The item stays inside that company.

- **Company Role.** From the company web panel only. The News menu is always there. Create News appears only when the role includes the news list permission. Add, edit, delete, and status are separate permissions. The mobile app does not show News for Company Role.

Site Management, a Site Supervisor, and a Guard cannot publish news. They only read it.

## **2. What is saved**

- **Title.** Required in English, Hindi, Arabic, and Urdu. On the web, each title is 5 to 100 characters. On the Security Company’s phone, each title is 5 to 150 characters.

- **Description.** Required in the same four languages. It can include formatting such as bold, lists, and links. On the web, the plain text is 15 to 1,000 characters in each language. On the phone, it is 10 to 5,000 characters.

- **Audience.** One group only. On the web the choices are Company, Site Management, Site Supervisor, and Employee. On the Security Company’s phone the choices are Company, Site Supervisor, and Employee. Site Management is not offered on the phone.

- **Company audience.** An Admin or a Sub Admin must tick Send to Security Company, pick one or more company roles, or both. All is one of the role choices and means every Company Role role. All does not include the Security Company unless Send to Security Company is also ticked. The Security Company and Company Role must pick one or more company roles, or All. They do not have a switch for the Security Company, so a company item aimed at roles does not appear in the Security Company’s My News. The owner still sees it under Create News.

- **Other audiences.** Site Management, Site Supervisor, and Employee each mean every account of that type. One site, one supervisor, or one employee cannot be chosen. Admin and Sub Admin news of this kind reaches that type in every company. Company news of this kind reaches that type only inside that company.

- **Files.** Optional. A file can be a PDF, PNG, JPG, JPEG, or WEBP. The web form allows 5 files. The phone form allows 6 files, and each file can be up to 30 MB.

- **Publisher and time.** The person who published it, their user type, the company when a company published it, and the time it was created. Admin and Sub Admin items are not tied to one company.

- **Status.** A new item is active. It can later be turned inactive. Inactive items stay on the publisher’s list and leave every reader’s list.

## **3. Who receives the news**

Nobody is notified. The item shows up when that person opens News or My News. Only active items are shown. Search on a reader’s list matches the English title and the English description. The list is newest first.

- **Admin and Sub Admin.** They do not receive news. They only publish it.

- **Security Company.** My News shows items that were sent to the Security Company. That is Admin or Sub Admin news with Send to Security Company ticked. A company item appears here only when that same flag was stored on it.

- **Company Role.** My News shows company-audience items whose role is All or is their own role. The item can come from Admin or Sub Admin, or from their own company. An item sent only to the Security Company is not shown to staff.

- **Site Management.** News aimed at Site Management, from Admin or Sub Admin, or from their company.

- **Site Supervisor.** News aimed at Site Supervisor, from Admin or Sub Admin, or from their company.

- **Guard.** News aimed at Employee, from Admin or Sub Admin, or from their company. On the reader’s screen this audience is called Employee.

## **4. What each panel sees**

Anyone who can open an item can read the title, the description, the date, and the files. On the web management list, the view shows all four languages. My News on the web shows the language of the screen. On the phone, the detail has tabs for English, Hindi, Arabic, and Urdu. Arabic and Urdu read right to left.

The management list is a table: title, description, audience, role, status, and actions. Search matches the English title and the English description. The audience and the status can filter it. The list is newest first. Opening an item does not change it. Delete asks for a confirmation and shows the title. Delete removes the item from every list and removes its files.

On the web, the audience cannot be changed after the item is saved. The title, the description, and the files can still be changed.

- **Admin panel.** Web menu News. The list is news published by Admin and Sub Admin. The Admin can add, edit, delete, and turn status on or off. There is no My News inbox on this panel.

- **Sub Admin.** The same News screen, and only when the role includes the news list permission. Add, edit, delete, and status each need their own permission. A Sub Admin who has only the list permission can open the list and view an item.

- **Company panel, web.** The Security Company always has News, with Create News and My News. Company Role always have News. Create News is there only when the role includes the news list permission. Without that permission, the menu opens My News.

Create News lists that company’s items, including items published by other staff of the same company. The Security Company can add, edit, delete, and change status on any item of the company. Company Role can add when the role includes add. They can edit any item of the company when the role includes edit. They can delete an item, and they can change its status, only when they published it themselves and the role includes that permission.

My News is a card list. It has search and no status filter, because inactive items are already hidden. It is view only. The date uses the company time zone.

- **Security Company, mobile app.** Settings, then News, then Create News and My News. Create News has search, a filter, add, edit, delete, and status. My News has search and is view only. The phone form does not offer Site Management as an audience.

- **Site Management panel.** Web menu News, and My News on the phone. The list is active news aimed at Site Management. They can open an item. They cannot add, edit, delete, or change status.

- **Site Supervisor.** The mobile app, under Settings, My News. The small web menu does not include News. The list is active news aimed at Site Supervisor. They can open an item. They cannot publish one.

- **Guard.** The mobile app, under Settings, My News. The list is active news aimed at Employee. They can open an item. They cannot publish one.

# **Role and permission**

A role is a name plus a set of permissions. It does not open a new login page. It decides which screens and which actions one staff account can use.

There are two separate lists. An Admin role is used by a Sub Admin on the Admin panel. A company role is used by Company Role. On the company screens this person is called a Supervisor. They use the company web panel and the company mobile app. An Admin permission stays on the Admin list. A company permission stays on the company list.

The Admin sees every Admin module. The Security Company sees every company module. A Sub Admin sees the modules on the Admin role. Company Role see the modules on the company role.

## **1. How a request is checked**

A Sub Admin signs in on the Admin login. Company Role sign in on the company login. The mobile app refuses an Admin and a Sub Admin. Sign-in is refused when the account is inactive, and when the attached role is inactive. After a successful sign-in, the session keeps that role’s permission names. The Admin and the Security Company skip this read. Their session is the full panel.

### **What the screen is allowed to show**

The sidebar is built from those permission names. A page opened by URL without the permissions for that page sends the person to the permission-denied page. The dashboard address stays open. Its cards appear for a Sub Admin when the role includes Dashboard, and for Company Role when the role includes Dashboard.

### **What the server checks**

Hiding a menu only changes the screen. Each list, save, edit, status change, and delete asks the server again. The server checks three things, in order.

- **The sign-in.** The token must be valid, still stored for that person, and the account must still be active.

- **The account type.** The action must allow this kind of user. Admin role actions allow the Admin and the Sub Admin. Company role actions allow the Security Company and Company Role.

- **The role.** For a Sub Admin or for Company Role, the server loads the role and reads its permission names. Every name required by that action must be on the role. A missing name refuses the action. The Admin and the Security Company skip this check.

The names come from the saved role. When an action needs two permissions, both have to be present.

### **When the role changes while someone is signed in**

- **Name or permissions change.** Each signed-in person on that role receives an update. They stay signed in. The sidebar follows the new set, and the next request uses the new set.

- **Role turned off.** Those people are signed out at once and their tokens are cleared. They can sign in again after the role is turned back on.

- **Role turned back on.** Anyone still connected on that role is signed out as well, so the next sign-in uses the active role.

- **Inactive role.** An inactive role is edited only after it is turned back on.

- **Own role.** A Sub Admin does not edit or delete the role they themselves are using. Company Role have the same limit on their own role.

## **2. Admin role**

On the Admin panel the sidebar group is Role and Permission. It has two screens.

- **Admin list.** The Sub Admin accounts.

- **Role list.** The Admin roles those accounts use.

The group is on the menu for the Admin. For a Sub Admin it appears when the role includes Sub Admin list or Role list. The Admin list item needs Sub Admin list. The Role list item needs Role list.

### **Creating a role**

The Admin opens the role list and chooses Add role. The screen loads the Admin permission catalog, grouped by module, in the language of the screen. The Admin names the role and ticks the actions that role may perform. A Sub Admin sees Add role when their own role includes Role list and Role add.

### **What is entered**

- **Role name.** Required. 2 to 100 characters. Letters, numbers, and spaces. It must contain at least one letter. It must be unique among the platform’s Admin roles.

- **Permissions.** Required. At least one box must be ticked. The person can tick one action, tick every action in a module, or tick every permission on the form.

### **What happens when the role is saved**

- **Stored for the platform.** The role is kept under the platform Admin. The Admin and every Sub Admin share one role list.

- **Admin permissions only.** Every ticked permission must be an active Admin permission. If any id belongs to the company list, or is no longer active, the role is not created.

- **Starts active.** The role list shows the name and the status. The list can be searched by name and filtered by active or inactive.

Edit, and turning a role on or off, need Role list and Role update. On this Admin list the status switch is available to a Sub Admin whose role includes Role update. Delete needs Role list and Role delete. Delete is refused while any Sub Admin still has the role, including an inactive Sub Admin. Delete hides the role. The old record stays, and the product writes an activity note for the delete.

## **3. Sub Admin account**

The Admin opens the Admin list and chooses Add Sub Admin. A role must already exist. The form loads the platform’s roles so one can be attached. That role lookup is allowed for a person who can add a Sub Admin, even when they cannot open the role list itself.

### **What is entered**

- **Name.** Required. 2 to 50 characters. Letters, spaces, and hyphens.

- **Email.** Required. This becomes the login. It must be unique.

- **Mobile number.** Required. 8 to 16 characters. It must be unique.

- **Password.** Required when the account is created. 8 to 20 characters, with an uppercase letter, a lowercase letter, a number, and a special character. It is stored hashed. The edit screen does not change the password.

- **Role.** Required. One Admin role that already exists.

### **What happens when the account is created**

The same three checks run: a valid active sign-in, an allowed account type, and, for a Sub Admin caller, both Sub Admin list and Sub Admin add. The role must belong to the platform Admin. The product creates an active Sub Admin and attaches the chosen role. It does not email the login. The Admin gives the email and password to that person. That person signs in on the Admin login and sees the modules on the role.

### **After the account exists**

The Admin list shows name, email, mobile, role name, and status. It can be searched by name, email, or mobile, and filtered by active or inactive.

Edit can change the name, email, mobile, and role. Email and mobile must stay unique. Changing the role changes what that person can do. If they are signed in and that role’s permissions change, the open session reloads. The edit form does not set a new password.

The password button is a separate action. The Admin can set a new password for a Sub Admin. A Sub Admin can do that with the Change Sub Admin Password permission. The button is hidden on that person’s own account.

Turning a Sub Admin off signs that person out and stops their chat. Turning them back on lets them sign in again and restores chat. Delete hides the account, signs them out, and stops their chat. The old record stays.

These actions use the Sub Admin permissions. The list needs Sub Admin list. Add needs Sub Admin list and Sub Admin add. Edit and the account status need Sub Admin list and Sub Admin update. Delete needs Sub Admin list and Sub Admin delete.

## **4. What an Admin role can include**

The Add role and Edit role screens group the Admin catalog by module. Names follow the language of the screen. On this form, Change company password is shown under Company, and Change Sub Admin password is shown under Role and permission.

- **Dashboard.** The dashboard cards.

- **Company.** Company list, add, update, and delete. Guard list and guard details. Site list and site details. Employee salary history. Change company password.

- **Package.** Package list, add, update, and delete.

- **Role and permission.** Role list, add, update, and delete. Sub Admin list, add, update, and delete. Change Sub Admin password.

- **Support ticket.** List, view chat, send a message, and close.

- **SOS.** SOS list.

- **Incident types.** List, add, and update.

- **Announcement.** List, add, edit, status, and delete.

- **News.** List, add, edit, status, and delete.

- **Policy.** List, add, edit, status, and delete.

- **Send notification.** List and add.

- **Send email.** List and add.

- **Feedback.** Feedback list.

- **Notes.** Notes list.

- **Common settings.** View and update.

- **Admin profile.** View profile, update profile, and change password.

## **5. Company role**

When a company is created, the product creates one company role for each active template. Each of those roles starts with only the Dashboard permission. Company Role on a new role can open the dashboard. The other company modules appear after the Security Company edits that role and ticks them.

On the company web panel the sidebar group is Role and Permission. It has two screens: Supervisor list, which is the Company Role accounts, and Role list, which is the company roles. The same two screens are on the company mobile app, under Profile. The Admin and a Sub Admin do not open this on the phone.

The group is on the menu for the Security Company. For Company Role it appears when the role includes Supervisor list or Role list. Supervisor list needs Supervisor list. Role list needs Role list.

### **The roles a company starts with**

Each new company receives these roles. The name can be edited later. The code stays with the role and is what escalation uses for CEO.

- **CEO.** Code CEO.

- **HR.** Code HR.

- **Finance.** Code FINANCE.

- **Operations Manager.** Code OPERATIONS_MANAGER.

- **General Manager.** Code GENERAL_MANAGER.

- **Supervisor.** Code SUPERVISOR. This is a company role name. It is separate from a site supervisor.

- **Technical Team.** Code TECHNICAL_TEAM.

- **Engineering Team.** Code ENGINEERING_TEAM.

- **Others.** Code OTHERS.

A template has a code and a default name. The code is stored in capitals, starts with a letter, and may contain letters, numbers, and underscores, up to 50 characters. The default name is up to 100 characters and may contain letters, numbers, spaces, and hyphens. The code is unique on the platform.

A template added later is copied onto every existing company that does not already have that code. The new role starts with only the Dashboard permission. Turning a template off keeps it off the next company that is created. Roles already on companies stay as they are. A template code stays fixed, and the template stays in place, while any company still has a role with that code. There is no template screen in the Admin menu. The company works with the roles it already has.

### **Editing a company role**

The company role list shows the name and the status. It can be searched by name and filtered by active or inactive. The Security Company can edit a role, turn it on or off, and delete it. Company Role can edit or turn a role on or off when the role includes Role list and Role update. They can delete when the role includes Role list and Role delete. On the web and on the phone, edit, status, and delete are hidden on the role that person is using.

The Add role button is not on the company web list and not on the phone list. The company changes the roles that were created from the templates. The edit screen loads the company permission catalog, grouped by module, in the language of the screen. On that form, Guard is shown as Employee and Guard type is shown as Employee type.

### **What is entered on the role**

- **Role name.** 2 to 100 characters. Letters, numbers, and spaces. At least one letter. Unique among that company’s roles.

- **Permissions.** At least one box. One action, a whole module, or every permission on the form. Every id must be an active company permission. An Admin permission is refused and the role is not saved.

An inactive role is edited after it is turned back on. Delete is refused while any Company Role user still has the role, including an inactive user. Delete hides the role, keeps the old record, and writes an activity note.

## **6. Company Role account**

The Security Company opens Supervisor list and adds a person. Company Role can do this when the role includes Supervisor list and Supervisor add. A company role must already exist. The form loads that company’s roles. That lookup is allowed for a person who can add Company Role, even when they cannot open the role list.

### **What is entered**

- **Name.** Required. 2 to 50 characters. Letters, spaces, and hyphens.

- **Email.** Required. This becomes the login on the company login. It must be unique.

- **Mobile number.** Required. 8 to 16 characters. It must be unique.

- **Password.** Required when the account is created. 8 to 20 characters, with an uppercase letter, a lowercase letter, a number, and a special character. It is stored hashed. The edit screen does not change the password.

- **Role.** Required. One company role that already exists.

### **What happens when the account is created**

The same three checks run. For a Company Role caller, add needs Supervisor list and Supervisor add. The role must belong to that company. The product creates an active Company Role user for that company and attaches the role. It does not email the login. The Security Company gives the email and password to that person. That person signs in on the company login, and on the company mobile app, and sees the modules on the role.

### **After the account exists**

The Supervisor list shows name, email, mobile, role name, and status. It can be searched by name, email, or mobile, and filtered by active or inactive. The same list is on the phone.

Edit can change the name, email, mobile, and role. Email and mobile must stay unique. Changing the role changes what that person can do. If they are signed in and that role’s permissions change, the open session reloads.

The password button is separate. The Security Company can set a new password. Company Role can do that with Change Supervisor password. The button is hidden on that person’s own account.

Turning the account off signs that person out and stops their chat. Turning it back on lets them sign in again and restores chat. Delete hides the account, signs them out, and stops their chat. The old record stays.

These actions use the Supervisor permissions. The list needs Supervisor list. Add needs Supervisor list and Supervisor add. Edit and the account status need Supervisor list and Supervisor update. Delete needs Supervisor list and Supervisor delete.

## **7. The CEO role**

Support tickets and complaints that escalate look for an active Company Role user on the company’s CEO role. The role matches when its code is CEO, or when it has no code and its name is CEO, and the role itself is active.

When that person exists, the escalated ticket or complaint is assigned to the CEO role. A person on that role can act on the escalated item when their role also includes the support or complaint permission for that action. When nobody active is on the CEO role, the item stays with the Security Company. If a CEO user is added later, an escalated item that was waiting with the company can be moved onto the CEO role.

News, announcements, and policies can be aimed at a company role, including CEO. Assigning news, announcements, and policies is available to the Security Company and to every Company Role user. Creating and managing those items still follows the role: the create screens need the matching list permission.

## **8. What a company role can include**

The edit screen groups the company catalog by module. A new company role from a template starts with Dashboard only. The Security Company ticks the rest.

- **Dashboard.** The dashboard cards.

- **Employee type.** List, add, update, and delete.

- **Employee.** List, view, add, update, and delete. Change employee password. Expire-document notification.

- **Site.** List, view, add, update, and delete. Site QR code. Change site password.

- **Site supervisor.** List, view, add, update, and delete. Change site supervisor password.

- **Shifting.** List, add, update, and delete.

- **Instruction.** List, add, update, and delete.

- **Scheduling.** List, add, update, and delete.

- **Attendance.** Attendance list. Manual add or update. Delete attendance. Attendance approval list and add. Manual entry list and add.

- **Leave policy.** Leave policy list. Change leave policy.

- **Leave.** List, view, add, update, and approve or reject.

- **Payroll.** Payroll setting list, history, and update. Payroll summary. Release salary.

- **Penalty options.** List, add, and update.

- **Penalty.** List, view, add, and review.

- **Task.** Task list, add, update, and delete. Scheduled task list. Delete a scheduled task.

- **Visitor.** List and delete.

- **Complaint.** List, view, reply, and delete.

- **Incident reports.** Shown on the form as incident-reports. List, history, add or edit a response, and assign.

- **SOS.** SOS history.

- **Support ticket.** List, create, view chat, send a message, and close.

- **Profile update requests.** List and manage.

- **Account delete request.** List, and approve or reject.

- **Peer verification.** List, view the photo, assign, assign again, and close.

- **Missed selfie actions.** List, and send a selfie reminder.

- **Assets.** List, view, add, update, delete, and assign.

- **Asset categories.** List, add, and update.

- **Announcement.** List, add, edit, status, and delete.

- **News.** List, add, edit, status, and delete.

- **Policy.** List, add, edit, status, and delete.

- **Send notification.** List and add.

- **Send email.** List and add.

- **CMS page.** View and change content.

- **Notes.** Notes list.

- **Settings.** Holiday settings, selfie reminder settings, grace settings, and common settings. Each has view and update.

- **Company settings.** View and update.

- **Company profile.** View profile, update profile, and change password.

- **Supervisor.** This group on the form holds the company role screens and the Company Role screens. Role list, add, update, and delete. Supervisor list, add, update, and delete. Change supervisor password. Employee availability list.

## **9. Who can do this**

- **Admin.** Creates and edits Admin roles, deletes them, and manages Sub Admin accounts. The permission list is not applied to the Admin. On the Admin role list, the status switch is the control used by a Sub Admin who has Role update. The Admin does not manage a company’s staff from the company role screens.

- **Sub Admin.** An Admin-panel action only when the Admin role includes every permission that action requires. The screen hides the rest, and the server refuses the rest.

- **Security Company.** Every action on that company’s roles and Company Role. The permission list is not applied to the Security Company. The Security Company does not use the Admin role list.

- **Company Role.** A company action only when the company role includes every permission that action requires. The same hide and refuse rule applies. This person does not edit or delete the role they are using.

- **Site Management, site supervisor, and guard.** These accounts do not manage Admin roles or company roles.

<!-- -->

- **Assets Summary**

- An asset is a company item, such as a uniform, a device, a vehicle, or other equipment. The company stores it once. It starts in the company pool, shown as Available. The company can give it to a site supervisor, or straight to an employee. A site supervisor can then give a site-held asset to an employee. Each add, edit, assign, return, and move is kept on that asset.

- There is no approve or reject step and no payroll effect. Nobody is notified when an asset is added, assigned, returned, or moved. Closing a screen does not remove the asset. An asset that is still with a site supervisor or an employee cannot be turned off or deleted. A deleted asset leaves the list. Its serial number can be used again after that. The Admin and a Sub Admin do not see Assets. They cannot add one or assign one.

# **1. Who works with assets**

- The company owner works from the company web panel and the mobile app. The owner adds categories and assets, assigns them, returns them, moves them to another person, edits them, turns an available asset on or off, and deletes an available asset.

- Company staff use the same screens, and only the actions the role includes. The permissions are category list, category add, category update, asset list, asset add, asset view, asset update, asset delete, and asset assign. Asset view is required to open one asset. Asset list alone is not enough. Asset assign covers assign, return, and move to another person.

- A Site Supervisor uses the mobile app. The small web menu does not include Assets. The list is assets on the supervisor's sites that are with the site supervisor or with an employee. The supervisor can assign a site-held asset to an employee, return an asset, and move an employee-held asset to another employee. The supervisor cannot add, edit, delete, or manage categories.

- Site Management uses the site web panel, on the Assets screen. The list is assets with that site, and assets held by an employee of that site. This panel can open one asset and read its history. It cannot add, edit, assign, return, or delete.

- A Guard uses the mobile app. The list is only the assets that employee holds now. The guard cannot open the detail screen. The guard can hand an asset to another active employee on the same site. The guard can return an asset only when the company has allowed that employee to return assets.

| **Person**      | **Where**                                    | **Can do**                                                                                                                                             | **Cannot**                                                              |
|-----------------|----------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------|
| Company owner   | Company web panel and the mobile app         | Add categories and assets, assign, return, move, edit, turn an Available asset on or off, and delete an Available asset                                | —                                                                       |
| Company staff   | The same screens                             | Only the actions the role includes. View is required to open one asset. Assign covers assign, return, and move                                         | An action the role does not include. List alone does not open one asset |
| Site Supervisor | Mobile app. The small web menu has no Assets | Assign a site-held asset to an employee, return an asset, and move an employee-held asset to another employee                                          | Add, edit, delete, or manage categories                                 |
| Site Management | Site web panel                               | Open one asset and read its history                                                                                                                    | Add, edit, assign, return, or delete                                    |
| Guard           | Mobile app                                   | See assets they hold now. Hand one to another active employee on the same site. Return one when the company has allowed that employee to return assets | Open the detail screen                                                  |

- 

# **2. Categories**

- Categories belong to one company. The company owner and company staff open them from the web menu Assets, then Categories, and from Categories on the mobile app. Site Management, the Site Supervisor, and the Guard do not manage categories.

- The first time a company opens categories, and none exist yet, five are created: Uniform, Equipment, Device, Vehicle, and Other. A category name is 2 to 50 characters. It must be unique in that company. Upper and lower case count as the same name. Letters, numbers, spaces, dots, hyphens, and underscores are allowed.

- A category can be turned off only when no asset still uses it. There is no delete. An inactive category cannot be chosen when an asset is added or edited. Company staff need the category list permission to open the category screen, category add to create one, and category update to rename one or turn it on or off. Staff who can add an asset, or who can open the asset list, can still read the category names so they can pick one.

| **Rule**          | **Detail**                                                                                                                                                                                     |
|-------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Owner             | One company. The company owner and company staff. Site Management, the Site Supervisor, and the Guard do not manage categories                                                                 |
| First list        | Uniform, Equipment, Device, Vehicle, and Other, when the company opens categories and none exist yet                                                                                           |
| Name              | 2 to 50 characters. Unique in that company. Upper and lower case count as the same name. Letters, numbers, spaces, dots, hyphens, and underscores                                              |
| Turn off          | Allowed only when no asset still uses it. An inactive category cannot be chosen when an asset is added or edited                                                                               |
| Delete            | There is no delete                                                                                                                                                                             |
| Staff permissions | Category list to open the screen, category add to create one, category update to rename one or turn it on or off. Staff who can add an asset, or open the asset list, can still read the names |

- 

# **3. What is saved on an asset**

- The name is 2 to 50 characters. Letters, numbers, spaces, dots, hyphens, and underscores are allowed. The serial number is required, 2 to 50 characters. Letters, numbers, dots, hyphens, underscores, and slashes are allowed. It must be unique in that company among assets that have not been deleted. Upper and lower case count as the same serial. After an asset is deleted, its serial number can be used again.

- The category is required. It must be an active category of that company. Condition is Good, Fair, Damaged, or Lost. A new asset is Good when no condition is chosen. The description is optional, up to 255 characters. Photos are optional, up to 5, and each photo is JPEG, JPG, PNG, or WEBP.

- Where it is can be Available, which is the company pool, With Site Supervisor, or With employee. An asset with a site supervisor stores that supervisor and that one site. An asset with an employee stores that employee and that employee's site. A company-pool asset has no person and no site. On the list, the holder shown is the employee, otherwise the supervisor, otherwise the site, otherwise Company pool.

- A new asset is active. Only an Available asset can be turned off. An inactive asset cannot be assigned. An asset that is with a site supervisor or an employee cannot be turned off and cannot be deleted. The asset also keeps the person who created it and the time it was added.

| **Kept on the asset** | **Detail**                                                                                                                                                                                                                 |
|-----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Name                  | 2 to 50 characters. Letters, numbers, spaces, dots, hyphens, and underscores                                                                                                                                               |
| Serial number         | Required. 2 to 50 characters. Letters, numbers, dots, hyphens, underscores, and slashes. Unique among assets that have not been deleted. Upper and lower case count as the same serial. A deleted serial can be used again |
| Category              | Required. An active category of that company                                                                                                                                                                               |
| Condition             | Good, Fair, Damaged, or Lost. A new asset is Good when none is chosen                                                                                                                                                      |
| Description           | Optional, up to 255 characters                                                                                                                                                                                             |
| Photos                | Optional, up to 5. JPEG, JPG, PNG, or WEBP                                                                                                                                                                                 |
| Where it is           | Available, which is the company pool. With Site Supervisor. With employee                                                                                                                                                  |
| Who holds it          | A supervisor asset stores that supervisor and that one site. An employee asset stores that employee and that employee's site. A pool asset has no person and no site                                                       |
| Active                | A new asset is active. Only an Available asset can be turned off. An inactive asset cannot be assigned. An assigned asset cannot be turned off or deleted                                                                  |
| Who added it          | The person who created it, and the time it was added                                                                                                                                                                       |

- 

# **4. How an asset is given out**

- One step can include several assets. Notes are optional, up to 255 characters. Only an active asset can be given out. The asset cannot be given to the person who already holds it.

- When the company gives an asset to a site supervisor, the company picks a site and a supervisor who is assigned to that site. Every asset in the step must be Available. After this, each asset is With Site Supervisor, held by that supervisor, at that one site. It is not spread across the supervisor's other sites.

- When the company gives an asset to an employee, the company picks a site and an employee of that site. An asset can come from the company pool, or it can already be With Site Supervisor at that same site. After this, the asset is With employee, at that employee's site. The supervisor is cleared.

- When a Site Supervisor gives an asset to an employee, the supervisor picks an employee on a site the supervisor is assigned to. The asset must already be With Site Supervisor, and that site must be both the supervisor's site and the employee's site. After this, the asset is With employee. A supervisor cannot give out a company-pool asset, and cannot send an asset to a site they are not assigned to.

| **From**        | **To**                                              | **Asset must be**                                                                         | **After**                                                         |
|-----------------|-----------------------------------------------------|-------------------------------------------------------------------------------------------|-------------------------------------------------------------------|
| Company         | A site supervisor assigned to the chosen site       | Available. Every asset in the step                                                        | With Site Supervisor, held by that supervisor, at that one site   |
| Company         | An employee of the chosen site                      | Available, or already With Site Supervisor at that same site                              | With employee, at that employee's site. The supervisor is cleared |
| Site Supervisor | An employee on a site the supervisor is assigned to | With Site Supervisor, and that site is both the supervisor's site and the employee's site | With employee. A company-pool asset cannot be given out this way  |

- 

# **5. Return**

- Notes are optional, up to 255 characters. An asset that is in the company pool cannot be returned. The company returns an asset that is With Site Supervisor or With employee. It goes back to the company pool and becomes Available. The site, the supervisor, and the employee are cleared.

- A Site Supervisor can return an asset from an employee. The asset goes back to that site. It is With Site Supervisor. The employee is cleared. The site stays. No supervisor is stored on it after this return. A Site Supervisor can also return an asset that is With Site Supervisor. That one goes back to the company pool and becomes Available.

- A Guard returns only their own asset, and only when Can return assets is turned on for that employee. They must choose company or site. Company sends it to the company pool. Site sends it back to that site.

- The company sets the default for Can return assets in company settings. On save, if that switch changed, the company chooses whether the new default applies to every employee, or only to employees added after that. Each employee can still be turned on or off on the add-employee and edit-employee screens. A new employee starts from the company default.

| **Who returns it** | **From**                                               | **Where it goes**                                                                                               |
|--------------------|--------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------|
| Company            | With Site Supervisor, or With employee                 | Company pool, Available. Site, supervisor, and employee are cleared                                             |
| Site Supervisor    | With employee                                          | Back to that site, With Site Supervisor. The employee is cleared. The site stays. No supervisor is stored on it |
| Site Supervisor    | With Site Supervisor                                   | Company pool, Available                                                                                         |
| Guard              | Their own asset, and only when Can return assets is on | Company pool, or back to that site. The guard must choose company or site                                       |

- 

# **6. Move to another person**

- Notes are optional, up to 255 characters. The new person cannot be the person who already holds the asset. The asset must be active.

- The company can move an asset that is With Site Supervisor to a different supervisor at a site, or move an asset that is With Site Supervisor or With employee to an employee. The employee must belong to a site. A Site Supervisor can move an asset that is With employee to another employee. Both employees must be on the same site, and that site must be one the supervisor is assigned to. The new employee must be active.

- A Guard can hand their own asset to another active employee on the same site. This is a shift handover. The asset stays With employee. The site does not change. The new employee becomes the holder. The guard cannot hand it to themselves, or to an employee on another site.

| **Who moves it** | **From**             | **To**                                                                                               |
|------------------|----------------------|------------------------------------------------------------------------------------------------------|
| Company          | With Site Supervisor | A different supervisor at a site, or an employee who belongs to a site                               |
| Company          | With employee        | An employee who belongs to a site                                                                    |
| Site Supervisor  | With employee        | Another active employee on the same site, and that site is one the supervisor is assigned to         |
| Guard            | Their own asset      | Another active employee on the same site. The asset stays With employee and the site does not change |

- 

# **7. What each panel sees**

- The list is newest first. Search matches the name or the serial number. Filters are category, condition, and where the asset is: Available, With Site Supervisor, or With employee. The company can also filter by site when that person can see the site list. The Guard has no filters. Site Management does not get an Available filter, because the company pool is outside that site, and the site column is hidden on that list.

- Opening one asset shows the name, serial number, category, condition, holder, site, who created it, when it was created, the description, the photos, the current assignment, and history. History is the latest 30 events. The events are created, updated, turned on, turned off, deleted, assigned, returned, and moved to another person.

- The company panel uses the web menu Assets, with Categories and Assets. The same work is on the mobile app. The company owner always sees every action. Company staff see a part only when the role includes it. View is required to open one asset and its history. The Site Management panel uses the web menu Assets. There is no Categories item. The list and the detail are view only. History is on the detail screen.

- A Site Supervisor uses the mobile app. Assets is not on the small web menu. The list is limited to the supervisor's sites, including assets held by employees of those sites. Assign to employee, return, and move to another employee are on the phone. Add, edit, delete, and categories are not. Opening one asset shows its history. The site filter is hidden, because the list is already limited to those sites.

- A Guard uses the mobile app. The list is that employee's current assets only. There is no detail screen and no history. Return appears only when that employee is allowed to return assets, and the guard must choose company or site. Handing the asset to another employee on the same site is available from the list.

| **Panel**       | **List**                                                                                                                       | **Can do**                                                                                                         | **Cannot**                                                                |
|-----------------|--------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------|
| Company         | Every asset of that company. Web menu Assets, with Categories and Assets, and the mobile app                                   | The owner sees every action. Staff see a part only when the role includes it. View opens one asset and its history | A staff action the role does not include                                  |
| Site Management | Assets with that site, and assets held by an employee of that site. No Available filter. Site column is hidden                 | Open one asset and read its history                                                                                | Add, edit, assign, return, delete, or manage categories                   |
| Site Supervisor | Assets on the supervisor's sites that are with the site supervisor or with an employee. Mobile app only. Site filter is hidden | Assign to an employee, return, and move to another employee. Open one asset and its history                        | Add, edit, delete, or manage categories. The small web menu has no Assets |
| Guard           | Assets that employee holds now. No filters                                                                                     | Return when allowed, choosing company or site. Hand the asset to another active employee on the same site          | Open the detail screen or the history                                     |

# **Feedback**

Feedback is a short note about the product. It is stored once. The person who sends it does not get a list of what they sent. The Admin, and a Sub Admin whose role includes the feedback list, open it later from the admin panel. It stores a topic, a satisfaction choice, a description, who sent it, and the time it was sent.

There is no approve or reject step, no reply, no notification, and no payroll effect. Closing the form does not save a draft. After it is sent, it stays on the admin list. There is no edit and no delete.

## **1. Who can send feedback**

The screen is titled Give Feedback. On the web it opens from the profile menu. On the phone it opens from Settings. The Admin does not see it on either screen.

- **Sub Admin.** From the web profile menu, and from Settings on the mobile app.

- **Company.** The Security Company, from the web profile menu and from Settings on the mobile app.

- **Company Role.** A company role user, from the same places as the Security Company.

- **Site Management.** From the site web panel profile menu, and from Settings on the mobile app.

- **Site Supervisor.** From Settings on the mobile app. If the supervisor uses the web panel, Give Feedback is also on the profile menu.

- **Guard.** From Settings on the mobile app. If the guard uses the web panel, Give Feedback is also on the profile menu.

The form does not ask for a company, a site, or a user type. The sender is the signed-in account.

## **2. What the form asks for**

Under the title the screen says We’d love to hear from you. Topic, satisfaction, and description are required. The button is Submit Feedback.

- **Topic.** One of Feature, Suggestion, Bug, or Other.

- **Satisfaction.** On the web, Very Bad, Bad, Neutral, Good, or Excellent. On the phone the same five choices are labeled Very Sad, Sad, Neutral, Happy, and Very Happy.

- **Description.** Required on the screen. At most 300 characters. The box shows how many characters have been typed, out of 300. The placeholder is Write your feedback here...

On the web, Submit Feedback checks the three fields and shows a message under any field that is empty. On the phone, Submit Feedback stays off until all three are filled and the description is within 300 characters.

A successful send shows a success message and closes the form. A failed send shows an error message. On the web the form also closes after a failed send. On the phone the screen stays open so the person can try again.

## **3. What is saved**

- **Topic.** Feature, Suggestion, Bug, or Other.

- **Satisfaction.** One of the five choices, stored as a rating from Very Bad through Excellent.

- **Description.** Trimmed. At most 300 characters. The screen requires it. If a client omits it, the feedback is still stored with an empty description.

- **Sender.** The signed-in account and that account’s type. A topic or a rating outside the allowed choices is refused.

- **Time.** The time it was saved.

A company, a site, and a map point are not stored on the feedback. Files are not attached. A date sent with the phone form is not kept.

## **4. What the Admin sees**

The web menu is Feedbacks. The Admin always sees it. A Sub Admin sees it only when the role includes the feedback list permission. Company, Site Management, Site Supervisor, and Guard have no feedback list. There is no Excel or PDF export.

The list is newest first, 10 rows per page. It can be filtered by topic and by satisfaction. Search matches the description and ignores letter case. Opening a row shows the sender’s name, the topic, the satisfaction, the description, and the time it was sent. The view has no reply, edit, or delete.

- **Sub Admin.** Feedback sent by a Sub Admin. The page title is Sub Admin.

- **Company.** Feedback sent by the Security Company and by Company Role. The page title is Company. The name column is the account that sent it.

- **Site.** Feedback sent by Site Management. The page title is Site.

- **Employee.** Feedback sent by a Guard. The page title is Employee. The name column is the employee name.

A Site Supervisor can send feedback. That feedback is stored on the supervisor. It is not shown on these four lists.

## **5. What the sender sees**

The sender fills the form and sends it. They do not get a list of their own feedback, and they are not notified when it is saved. The company, Site Management, the site supervisor, and the guard cannot open someone else’s feedback. Only the Admin, and a Sub Admin with the feedback list permission, can read it.

# **Google 2FA**

Two-factor authentication is an extra sign-in check on the person’s own account. It uses Google Authenticator. It stays off until that person turns it on. Nobody else turns it on for them. Once it is on, the password alone does not open the account. Sign-in also asks for the 6-digit code from the authenticator app.

Admin, Sub Admin, the Security Company, Company Role, Site Management, a site supervisor, and a guard can each turn it on. The web panels and the mobile app share the same setup. A guard has no web login, so a guard turns it on in the app. An Admin and a Sub Admin do not sign in on the app, so they turn it on from the Admin panel.

## **1. Where to open it**

- **Web.** Profile menu, Authenticator. The page title is Google 2FA Authentication. The switch on the right is Two-Factor Authentication. Every signed-in web user can open this page. It does not depend on a role permission.

- **App.** Settings, Two-Factor Authentication. The switch shows whether it is on. The company, Site Management, a site supervisor, and a guard use this in the app.

While it is off, the page is the setup. While it is on, the setup steps are hidden. The web page then says the person can disable two-factor authentication, and the switch stays on.

## **2. Turning it on**

The setup has four steps: Download App, Scan QR Code, Backup Key, and Google Authenticator. Next moves forward. Previous goes back, from the second step. On the app, a step that is already done can be opened again.

### **Download App**

Install Google Authenticator. The web page links to Google Play and the App Store. The app opens the store for the phone it is running on.

### **Scan QR Code**

Moving onto this step creates a new secret and a QR code for this account. The name stored in Google Authenticator is MAHAM, then the person’s email, or the mobile number when there is no email. Scan the QR in the app. If the camera cannot scan it, copy the code under the QR and type it in by hand.

Going back to Download App and forward again replaces the QR. The code that must be used is the latest one.

### **Backup Key**

The same secret is shown again. Write it on paper. That key is how the authenticator is recovered if the phone is lost. The screen also says that resetting Google Authentication requires a support ticket and takes at least 7 days.

### **Google Authenticator**

On the web, Next opens a dialog titled Enter Your Authenticator Code. On the app, this step is Verify, and the code is typed on that screen. The code is the current 6 digits from Google Authenticator. A matching code turns two-factor authentication on. A code that does not match is refused, and the setting stays off. A code from about a minute before or after the current one is still accepted, so a small difference in the phone clock still works.

On the app, a success message confirms that two-factor authentication is on, and the person returns to Settings. On the web, the setup steps close and the switch stays on.

## **3. Signing in when it is on**

The person signs in with email or mobile and the password, the same as before. If two-factor authentication is on, that sign-in does not open the account. The next screen is Google Authenticator and asks for the authenticator code. A matching code completes the sign-in. On the web that opens the dashboard. A wrong code stays on that screen.

This check is the same on the web login and on the app login. A guard still cannot sign in on the web. An Admin or a Sub Admin still cannot sign in on the app. An inactive account is still refused.

Forgot password is a separate path. It uses the email or mobile one-time code. It does not ask for the authenticator code.

## **4. Turning it off**

On the web, the switch can be clicked only while two-factor authentication is on. Clicking it opens Disable Google Authenticator and asks for the current code. On the app, the switch in Settings opens the same disable dialog.

A matching code turns it off and deletes the saved secret. The next sign-in needs only the password. Turning it on again starts a new secret. The old QR and the old backup key no longer work. A wrong code leaves it on.

## **5. Resetting another person’s password**

Changing someone else’s password requires the signed-in person’s own two-factor authentication to be on. The check is on the person doing the reset, not on the person whose password is being changed.

- **Web.** Change Password on an employee, a site, a site supervisor, a Sub Admin, or a company uses this check. If the signed-in person has not turned two-factor authentication on, the dialog says it is required, and the button is Enable 2FA. That opens the authenticator page. The new password cannot be typed until the setup is finished. If it is already on, they enter their own 6-digit code first. That code is only a check. It does not turn the setting off. After it matches, they type the new password.

- **App.** Changing the password of an employee, a site, or a site supervisor works the same way. If two-factor authentication is off, the app says it is required and can open the setup. If it is on, the person enters their own code, and only then the new password screen opens.

Changing one’s own password does not ask for the authenticator code. It asks for the current password and the new password. That is Change Password in Settings.

## **6. Lost phone**

The backup key from the third step is the recovery the product gives the person. Keep it outside the phone. If the phone is lost and that key was not saved, the setup screen says resetting Google Authentication requires a support ticket and takes at least 7 days.

If the account says two-factor authentication is on but the secret is missing, a password reset of another person is blocked the same way as when it is off, and the person is sent to set it up again. The secret stays on the account. It is not shown again after setup. Each new setup replaces it.

# **Settings**

Settings is the signed-in person's own account screen on the web. It is opened from the account menu at the top of the panel. That menu shows the person's name and email, then Dashboard, Authenticator, Settings, Give Feedback, and Sign Out.

The Settings screen keeps the person's name, photo, email, and contact number. A company can also keep the company name, address, and attendance timezone here. A password change on this screen signs the other sessions out. Closing the screen before Save does not store a half-finished change.

## **1. Who can open Settings**

- **Admin.** Always. The account menu and the Settings screen are on the admin web panel.

- **Sub Admin.** The Settings item is shown when the role includes admin profile view or admin change password. The older email-setting permission also shows the Settings item, but that tab is not on the screen. Each tab inside still needs its own permission.

- **Security Company.** Always. User Profile, Change Password, and Company Settings are all shown.

- **Company Role.** The Settings item is shown when the role includes company profile view, company change password, or company setting view. Each tab still needs its own permission.

- **Site Management.** Always. User Profile, Change Password, and a QR Code tab are shown.

Guard and Site Supervisor do not get this web Settings screen, and they do not get this account menu.

## **2. User Profile**

The left side lists the tabs. User Profile is the first tab when the person is allowed to see it. The photo sits at the top. Name, email, and contact number sit under it. Save is at the bottom right.

- **Name.** Required. Letters and spaces only, 2 to 50 characters. Site Management sees this field as Site Name. That name allows letters, numbers, and spaces, from 2 to 100 characters.

- **Photo.** Optional. JPEG, JPG, PNG, or WEBP, up to 5 MB. The camera button is shown only when the person can update the profile. Clicking the photo opens a larger preview. If there is no photo, the first letter of the name is shown.

- **Email address.** Required. The field itself cannot be typed in. Change is shown only when the person can update the profile.

- **Contact number.** Required, with the country code. The field itself cannot be typed in. Change is shown only when the person can update the profile.

Save writes the name and the photo. A new email or contact number is written only after the checks in the next section, and only when Save is used. A person who can view the profile but cannot update it sees the fields, and does not see the camera, Change, or Save.

## **3. How email and contact number change**

Change does not type a new value into the field. It checks the current value first, then the new one. Both checks use a 4-digit code. The code can be sent again after 60 seconds.

- **Current value.** Change sends the code to the current email, or to the current contact number. The current contact number must be a valid phone number.

- **New value.** After that code is accepted, the person enters the new email or the new contact number. It cannot be an email or number that is already in use. A second code is sent to the new email or the new number. The new contact number is 8 to 16 characters.

- **Save.** After the second code is accepted, the new value appears on the form. It is stored only when Save is used. Name, photo, email, and contact number from that save are stored together. Leaving the screen before Save drops the new email or number.

## **4. Change Password**

Old password, new password, and confirm password are all required. Save is on this tab.

- **New password.** 8 to 20 characters. It must include an uppercase letter, a lowercase letter, a number, and a character that is not a letter or a number. It cannot be the same as the old password. Confirm password must match it.

- **Wrong old password.** The password is not changed.

- **Other sessions.** After a successful change, every other signed-in session for this person is signed out. The session that changed the password stays signed in.

## **5. Company Settings**

This tab is only on the company panel. The Security Company always has it. Company Role have it when the role includes company setting view. Save and the logo file are shown only for the Security Company, or for Company Role whose role includes company setting update. A staff user who can view the tab but cannot update it sees the fields and cannot save them.

- **Company name.** Required, 2 to 100 characters.

- **Address.** Required, 2 to 255 characters.

- **Country.** Required. Changing the country clears the state and the city.

- **State.** Optional. The list opens after a country is chosen. A country with no states says so.

- **City.** Optional. The list opens after a state is chosen. If the country has no states, cities for that country are listed directly.

- **Zip code.** Required, 4 to 10 characters, letters and numbers only.

- **Attendance timezone.** Required the first time it is saved. After a timezone is stored, the list is locked on this screen. The note on the field says the timezone cannot be changed after it has been added. If a country is saved and no timezone was chosen, the server stores a timezone from that country.

- **Logo.** Optional. SVG only. It can be removed before Save. Clicking it opens a preview.

Save updates that company's record. It does not change the signed-in person's name, email, or password.

## **6. Site QR code**

Site Management has one extra tab, QR Code. It shows that site's own QR code. The site can generate it, replace it with a new one, and download it. Other panels do not have this tab on Settings.

## **7. Authenticator**

Authenticator is a separate page, opened from the same account menu. It is shown for every signed-in web user who has that menu, including Admin.

Turning it on is four steps. Download the Google Authenticator app. Scan the QR code. The account name on that code is MAHAM, with the person's email or contact number. Keep the backup key. Enter the current code from the app. A wrong code does not turn it on.

When it is already on, the switch turns it off. Turning it off also asks for the current code. After it is off, the saved key is cleared. Sign-in then no longer asks for that code.

## **8. Give Feedback and Sign Out**

- **Give Feedback.** Shown for everyone on this menu except Admin. Topic is required: Feature, Suggestion, Bug, or Other. Satisfaction is required: Very Bad, Bad, Neutral, Good, or Excellent. Description is required, up to 300 characters. Submit stores the feedback with the person who sent it.

- **Dashboard.** Opens that panel's dashboard.

- **Sign Out.** Asks for confirmation. Yes ends this session, disconnects chat, and returns to the sign-in screen.

## **9. What each panel sees**

- **Admin panel.** Account menu: Dashboard, Authenticator, Settings, and Sign Out. Give Feedback is not on this panel. Settings has User Profile and Change Password. The admin can update their own name, photo, email, and contact number, and can change their own password.

- **Sub Admin.** Settings is in the account menu only when the role includes admin profile view, admin change password, or the email-setting permission. User Profile needs admin profile view. The camera, Change, and Save need admin profile update. Change Password needs admin change password. Give Feedback and Authenticator are on this panel.

- **Company panel.** The Security Company sees User Profile, Change Password, and Company Settings. They can update their own profile and the company record, change their password, turn Authenticator on or off, and send feedback.

- **Company Role.** Each tab follows the role. Company profile view opens User Profile. Company profile update allows the camera, Change, and Save. Company change password opens Change Password. Company setting view opens Company Settings. Company setting update allows Save and the logo on that tab. A staff user with none of these does not see Settings in the account menu. Give Feedback and Authenticator stay on the menu.

- **Site Management.** User Profile, Change Password, and QR Code. The name field is Site Name. They can update their own profile, change their password, manage that site's QR code, use Authenticator, and send feedback. They do not have Company Settings.

# **Remaining Modules**

- Sales Module

- <span class="mark">Verify in all module see past employee details</span>

- <span class="mark">star rating task & delivery wise</span>

- <span class="mark">Maintenance & Cleaning Requests</span>

- <span class="mark">Random Supervision</span>

- <span class="mark">Cleanliness & Compliance Checks</span>

- <span class="mark">Site Takeover Process</span>

- <span class="mark">Submit notes to the company for site management communication</span>

- <span class="mark">Archiving</span>

- <span class="mark">Contract Management with payment gateway integration</span>

- <span class="mark">Marketing</span>

- <span class="mark">Geo location add in task</span>

- <span class="mark">New request approval flow</span>

- <span class="mark">Final peer verification flow</span>

- Patrol & Transport System

- Multi-Site Management

- Cleaning & Maintenance Companies

- Payments — three distinct money flows

- Rating on delivery task

- Operation Management
