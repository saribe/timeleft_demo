# TimeLeft Event Discovery

TimeLeft is a social dining app that connects people over meals. This context covers discovering **Events**: browsing, filtering, searching, and sharing them.

## Language

### Events and places

**Event**:
A single scheduled TimeLeft gathering of one **Event Type**, held at one **Zone** at one **Start Time**.
_Avoid_: Meetup, session, activity

**Event Type**:
The kind of gathering an **Event** is, such as dinner, drink, run or brunch. The set is open: new types can appear at any time, and an Event with no type is of type other.
_Avoid_: Category, kind

**Zone**:
A neighbourhood within a **City** where an **Event** takes place.
_Avoid_: Area, district, neighbourhood, location

**City**:
A city that contains **Zones**, belonging to one **Country**.
_Avoid_: Market, region

**Country**:
A country that contains **Cities**.

**Location**:
The full place of an **Event**: its **Zone**, that Zone's **City** and that City's **Country**.
_Avoid_: Address, venue

**City Selection**:
The one **City** a member chooses for discovery, identified by its **Country** and City name.
_Avoid_: Market selection, location filter

**City Event Count**:
The number of retained catalog **Events** in a **City**, regardless of their **Event Status**.
_Avoid_: People count, attendee count

### Availability

**Capacity**:
The maximum number of seats an **Event** offers.
_Avoid_: Size, max, limit

**Booked**:
The number of seats already taken at an **Event**.
_Avoid_: Attendees, participants, reservations

**Spots Left**:
**Capacity** minus **Booked**, never below zero.
_Avoid_: Free seats, remaining

**Full**:
An **Event** with no **Spots Left**.
_Avoid_: Sold out

### Time and status

**Start Time**:
The moment an **Event** begins.
_Avoid_: Date (when you mean the instant), time

**Event Duration**:
The assumed length of an **Event**, fixed per **Event Type**, because the catalog publishes no end time.
_Avoid_: Length, end time

**Event Status**:
Where an **Event** stands right now: **Upcoming**, **Live**, **Past** or **Cancelled**.
_Avoid_: State, phase

**Happening Soon**:
The set of **Upcoming** **Events** whose **Start Time** falls within the next 72 hours.
_Avoid_: Featured events, imminent events

**Upcoming**:
An **Event** whose **Start Time** is still ahead.

**Live**:
An **Event** that has started and whose **Event Duration** has not yet elapsed.
_Avoid_: Ongoing, in progress, happening now

**Past**:
An **Event** whose **Event Duration** has elapsed.
_Avoid_: Finished, ended, expired

**Cancelled**:
An **Event** TimeLeft has called off. It overrides every other **Event Status**.
_Avoid_: Canceled, deleted

### Catalog

**Event Catalog**:
The complete set of **Events** TimeLeft publishes at one point in time, across every **City**.
_Avoid_: Feed, dump, events list

**Data Quality Issue**:
A defect in a published **Event** record that was either repaired or caused the record to be dropped.
_Avoid_: Bad data, corruption, validation error

**Selection**:
The **City Selection**, search text and **Event Type** filters a member currently has applied to the list of **Events**.
_Avoid_: Scope, query, view

**Status Summary**:
The total number of **Events** in the current **Selection** and the count per **Event Status**, ignoring any status filter, shown at the top of the discovery screen.
_Avoid_: Stats, dashboard, KPIs

**Shared Event Link**:
A link that identifies one **Event** and opens it directly in the app.
_Avoid_: Deep link (when talking product), share URL
