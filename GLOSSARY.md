# TimeLeft Event Discovery

TimeLeft is a social dining app that connects people over meals. This context covers discovering **Events**: browsing, filtering, searching, and sharing them.

## Language

### Events and places

**Event**:
A single scheduled TimeLeft gathering of one **Event Type**, held at one **Zone** at one start time.
_Avoid_: Meetup, session, activity

**Event Type**:
The kind of gathering an **Event** is, such as dinner, drink, run or brunch.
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

### Catalog

**Event Catalog**:
The complete set of **Events** TimeLeft publishes at one point in time, across every **City**.
_Avoid_: Feed, dump, events list

**Status Summary**:
The counts of **Events** per status shown at the top of the discovery screen, alongside the total.
_Avoid_: Stats, dashboard, KPIs

**Shared Event Link**:
A link that identifies one **Event** and opens it directly in the app.
_Avoid_: Deep link (when talking product), share URL
