import type { Unit } from '../../types.ts';

export const sdLld: Unit = {
  id: 'sd-lld',
  track: 'system-design',
  title: 'Low-level design (OOD)',
  icon: 'LLD',
  blurb: 'Class design rounds: SOLID, the five patterns that keep appearing, worked designs (parking lot, LRU/LFU, elevator, vending machine) and thread safety.',
  concepts: [
    // ─────────────────────────────────────────────────────────────────────────
    {
      id: 'sd-lld-solid',
      title: 'SOLID and composition over inheritance',
      hook: 'The handful of design rules interviewers grade your classes against, and why "has-a" usually beats "is-a".',
      explain: {
        story: {
          body: [
            'A low-level design round asks you to model a small system as classes in about 45 minutes, and often to implement the core methods. The interviewer is not checking pattern trivia; they are watching whether each class has one clear job, whether a new requirement means adding code rather than editing it, and whether the pieces could be tested alone.',
            'SOLID is a checklist for exactly that. Single responsibility: one reason to change. Open/closed: extend by adding classes, not editing working ones. Liskov substitution: a subclass must work anywhere its parent does. Interface segregation: small, focused interfaces. Dependency inversion: depend on interfaces and have concrete classes passed in.',
            'Composition over inheritance is the practical rule underneath. Inheritance welds behaviour into a family tree that is hard to change; composition plugs behaviour in as fields (a car has an engine) that you can swap, combine and test separately.',
            'A reliable round structure (Hello Interview\'s LLD framework): clarify requirements, list entities, design classes and relationships (10 to 15 minutes), implement the core methods, then cover edge cases and concurrency.',
          ],
          takeaway: 'One job per class, extend by adding, depend on interfaces, compose behaviour.',
        },
        visual: {
          body: [
            'Draw the service depending on interfaces, with concrete implementations hanging below each interface. Arrows point from the high-level class to the abstraction, never to a concrete class.',
            'Then contrast an inheritance tree that explodes (GasCar, ElectricCar, HybridCar, AutonomousElectricCar...) with a Car that holds a PowerSource and a DriveMode. Two small hierarchies combine freely instead of multiplying.',
          ],
          code: `          OrderService
     - payment: PaymentMethod  ─────────►  «interface» PaymentMethod
     - repo:    OrderRepository ───┐               ▲          ▲
     + checkout(cart)              │         CardPayment  WalletPayment
                                   ▼
                     «interface» OrderRepository
                          ▲              ▲
                    SqlOrderRepo    InMemoryOrderRepo (tests)

Inheritance explosion            Composition
Vehicle                          Car
 ├ GasCar                         - power: PowerSource   (Gas | Electric | Hybrid)
 ├ ElectricCar                    - drive: DriveMode     (Manual | Autonomous)
 └ AutonomousElectricCar ...      2 + 3 small classes, any combination`,
          takeaway: 'High-level classes point at interfaces; behaviour is plugged in.',
        },
        math: {
          body: [
            'Liskov substitution has a precise form: a subtype may not strengthen preconditions (demand more from callers) or weaken postconditions (promise less). Square extends Rectangle breaks it: Rectangle promises that setWidth leaves the height alone, and Square cannot keep that promise.',
            'Combinatorics make the case for composition. With 3 power sources and 2 drive modes, inheritance needs up to 3 × 2 = 6 leaf classes, and every new dimension multiplies again. Composition needs 3 + 2 = 5 small classes, and a new dimension only adds.',
          ],
          formula: 'SRP  one reason to change per class\nOCP  new behaviour = new class, not an edited switch\nLSP  subtype: preconditions no stronger, postconditions no weaker\nISP  clients depend only on methods they use\nDIP  high-level code depends on interfaces; concretes are injected\ninheritance: Π(options per dimension) classes   composition: Σ(options)',
          takeaway: 'Inheritance multiplies classes; composition adds them.',
        },
        example: {
          body: [
            'A notifier that switches on a type string violates open/closed: adding push means editing this method and every other switch like it. Replace the switch with an interface, one class per channel, and inject the list of channels.',
            'Now adding push is a new class plus one line where objects are wired together, and OrderService can be tested with a fake channel. That is dependency inversion and open/closed in one move.',
          ],
          code: `// Before: every new channel edits this method
void notify(String type, String user, String msg) {
  switch (type) {
    case "email" -> emailClient.send(user, msg);
    case "sms"   -> smsClient.send(user, msg);
    default      -> throw new IllegalArgumentException(type);
  }
}

// After: open for extension, closed for modification
interface Channel { boolean supports(String type); void send(String user, String msg); }

final class Notifier {
  private final List<Channel> channels;                 // injected
  Notifier(List<Channel> channels) { this.channels = channels; }
  void notify(String type, String user, String msg) {
    channels.stream().filter(c -> c.supports(type)).findFirst()
        .orElseThrow(() -> new IllegalArgumentException(type))
        .send(user, msg);
  }
}`,
          takeaway: 'Replace type switches with an interface and injected implementations.',
          task: {
            title: 'Pluggable notifier',
            problem: 'Send a message to a user over the channel a type names, such as email or SMS, so that adding a new channel needs no change to existing code. An unknown type is an error.',
            given: 'Notifier with email and SMS channels; notify("sms", "ana", "Shipped")',
            result: 'The SMS channel sends "Shipped" to ana; nothing else is sent',
          },
        },
      },
      checks: [
        {
          id: 'sd-lld-solid-q1',
          kind: 'choice',
          level: 1,
          prompt: 'ReportService queries the database, formats a PDF and emails it. Which principle does it most clearly violate?',
          options: [
            { text: 'Single responsibility', correct: true, why: 'It has three reasons to change: data access, formatting and delivery. Split them into collaborating classes.' },
            { text: 'Liskov substitution', why: 'There is no subtype here. LSP is about subclasses honouring their parent\'s contract.' },
            { text: 'Interface segregation', why: 'ISP concerns fat interfaces forced on clients. The issue here is one class doing three jobs.' },
          ],
        },
        {
          id: 'sd-lld-solid-q2',
          kind: 'choice',
          level: 2,
          prompt: 'What is wrong with this design?',
          context: `class Rectangle {
  protected int w, h;
  void setWidth(int w)  { this.w = w; }
  void setHeight(int h) { this.h = h; }
  int area() { return w * h; }
}
class Square extends Rectangle {
  @Override void setWidth(int w)  { this.w = w; this.h = w; }
  @Override void setHeight(int h) { this.w = h; this.h = h; }
}`,
          options: [
            { text: 'It breaks Liskov substitution: code that sets width 4 and height 5 on a Rectangle expects area 20, but a Square gives 25', correct: true, why: 'Square cannot keep Rectangle\'s promise that the two sides change independently, so it is not a safe substitute.' },
            { text: 'It breaks single responsibility because area() is in the same class', why: 'Computing its own area is squarely a shape\'s job.' },
            { text: 'Nothing; a square is a rectangle mathematically', why: 'Mathematical is-a is not behavioural is-a. Mutable setters make the subtype unsafe.' },
          ],
        },
        {
          id: 'sd-lld-solid-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Adding a new payment type requires editing a switch statement in five different classes. What is the best fix?',
          options: [
            { text: 'Introduce a PaymentMethod interface with one implementation per type, and call it polymorphically', correct: true, why: 'Open/closed: a new type becomes one new class, and the five switches disappear.' },
            { text: 'Move all five switches into one utility class', why: 'Centralizing helps a little, but every new type still edits existing code.' },
            { text: 'Replace the switch with if-else chains', why: 'Same problem in a different syntax.' },
          ],
        },
        {
          id: 'sd-lld-solid-q4',
          kind: 'choice',
          level: 3,
          prompt: "The interviewer asks: 'Why not model vehicles as Vehicle → Car → ElectricCar → AutonomousElectricCar?' Best answer?",
          options: [
            { text: 'Features vary independently, so inheritance multiplies classes for every combination; a Car composed of a PowerSource and a DriveMode handles any mix', correct: true, why: 'Composition adds options instead of multiplying them, and parts can be swapped or tested alone.' },
            { text: 'Deep inheritance is slow at runtime in Java', why: 'Virtual dispatch cost is negligible. The problem is design rigidity.' },
            { text: 'Java does not allow more than two levels of inheritance', why: 'Java allows any depth. It only forbids multiple inheritance of classes.' },
          ],
        },
      ],
      minutes: 15,
    },
    // ─────────────────────────────────────────────────────────────────────────
    {
      id: 'sd-lld-patterns',
      title: 'The patterns that keep appearing',
      hook: 'Strategy, State, Factory, Observer and Builder cover most LLD problems; learn the phrase in the prompt that calls for each.',
      explain: {
        story: {
          body: [
            'Each pattern answers one recurring question. Strategy: "there are several ways to compute this" (pricing rules, spot assignment). State: "the object behaves differently depending on its mode" (vending machine, elevator). Factory: "create the right kind of object from some input" (a Vehicle from a type code).',
            'Observer: "when this changes, several others need to know" (display boards updating when a spot frees up). Builder: "this object has many optional settings" (an HTTP request, a search query).',
            'One study guide counted Strategy in 18 of 20 common problems, so expect it nearly every time. Singleton is famous but usually a trap: it is global mutable state that is hard to test; create one instance at startup and inject it instead.',
          ],
          takeaway: 'Listen for the phrase in the requirement, then name the pattern.',
        },
        visual: {
          body: [
            'Keep this lookup table in your head. On the whiteboard, draw each pattern as one interface with two or three implementations, plus the class that holds a reference to it.',
            'Strategy and State look identical in a diagram: a context holding an interface. The difference is who swaps the object: the client picks a strategy, while a state object replaces itself with the next state.',
          ],
          code: `"several ways to compute X"            → Strategy  (context holds FeeStrategy)
"behaves differently in each mode"      → State     (context delegates to current state)
"create the right subtype from input"   → Factory   (VehicleFactory.create(type))
"notify A, B, C when X changes"         → Observer  (subject keeps List<Listener>)
"object with many optional settings"    → Builder   (Query.builder().limit(20).build())

Strategy:  Ticket ──► «FeeStrategy»  ◄── Hourly | FlatDaily | Weekend
State:     Machine ──► «State»       ◄── Idle | HasMoney | Dispensing
                        (each state calls machine.setState(next))`,
          takeaway: 'Strategy is chosen by the client; State changes itself.',
        },
        math: {
          body: [
            'Precise shapes: Strategy is a context with a field of an interface type, set at construction or by a setter. State is the same shape, but every state implements every event method and decides the next state. Factory is a method returning the interface type, so callers never name a concrete class. Observer is a subject with a list of listeners; notify costs O(n) listeners per event.',
            'Builder gives immutable objects with many optional fields without a telescoping constructor, and validates everything in one place, build(). Watch the costs: observers that never unsubscribe leak memory, and a slow observer called synchronously slows the subject.',
          ],
          formula: 'Strategy  context.strategy.compute(...)        client chooses\nState     context.state.onEvent(context)        state chooses next\nFactory   Interface create(input)               hides concretes\nObserver  for (l : listeners) l.onChange(e)     O(n) per event\nBuilder   new X.Builder().a(..).b(..).build()   validate in build()',
          takeaway: 'Same skeleton, different question answered.',
        },
        example: {
          body: [
            'Parking fees are the textbook Strategy. Each pricing rule is a class behind one interface; the ticket or exit gate holds whichever rule applies. Adding weekend pricing is a new class, not an edit.',
            'Note the rounding: fees round up to whole hours, and money is in integer cents. Saying both out loud is the kind of detail that reads as experience.',
          ],
          code: `interface FeeStrategy { long feeCents(Duration parked); }

final class HourlyFee implements FeeStrategy {
  private final long centsPerHour;
  HourlyFee(long centsPerHour) { this.centsPerHour = centsPerHour; }
  public long feeCents(Duration d) {
    long hours = Math.max(1, (d.toMinutes() + 59) / 60);   // round up, minimum 1 hour
    return hours * centsPerHour;
  }
}

final class FlatDailyFee implements FeeStrategy {
  public long feeCents(Duration d) { return 2_000 * (d.toDays() + 1); }
}

final class ExitGate {
  private final FeeStrategy fees;                           // injected, swappable
  ExitGate(FeeStrategy fees) { this.fees = fees; }
  long charge(Ticket t, Instant now) {
    return fees.feeCents(Duration.between(t.entry(), now));
  }
}`,
          takeaway: 'Strategy: one interface, one class per rule, injected.',
          task: {
            title: 'Parking fee at the exit gate',
            problem: 'Charge a car at the exit gate for how long it was parked, in integer cents, with the pricing rule chosen when the gate is set up and replaceable without editing the gate.',
            given: 'new ExitGate(new HourlyFee(300)); charge(ticket entered 9:00, now 11:10)',
            result: '900 (130 minutes round up to 3 hours)',
          },
        },
      },
      checks: [
        {
          id: 'sd-lld-patterns-q1',
          kind: 'choice',
          level: 1,
          prompt: 'The parking lot must support weekday pricing, weekend pricing and a monthly-pass rate, with more rules likely. Which pattern fits?',
          options: [
            { text: 'Strategy', correct: true, why: 'Several interchangeable ways to compute the same thing is the definition of Strategy.' },
            { text: 'Observer', why: 'Observer broadcasts changes to listeners. It does not choose between algorithms.' },
            { text: 'Singleton', why: 'Singleton limits instances. It says nothing about varying a calculation.' },
          ],
        },
        {
          id: 'sd-lld-patterns-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Strategy and State have the same class diagram. What actually distinguishes them?',
          options: [
            { text: 'With Strategy the client picks the algorithm; with State the state objects trigger transitions to the next state themselves', correct: true, why: 'State models a lifecycle driven by events. Strategy models a pluggable choice that does not change on its own.' },
            { text: 'Strategy uses interfaces and State uses abstract classes', why: 'Either can use either. The difference is who changes the current object.' },
            { text: 'State can only have two states', why: 'State machines can have any number of states.' },
          ],
        },
        {
          id: 'sd-lld-patterns-q3',
          kind: 'choice',
          level: 2,
          prompt: 'A SearchQuery class has a constructor with 9 parameters, 6 of them optional, and callers keep passing null in the wrong positions. Which pattern fixes it?',
          options: [
            { text: 'Builder', correct: true, why: 'Named setter-style calls make optional fields readable, and build() can validate and produce an immutable object.' },
            { text: 'Factory', why: 'A factory picks which type to create. It does not solve many optional parameters on one type.' },
            { text: 'Observer', why: 'Observer is about change notification, unrelated to construction.' },
          ],
        },
        {
          id: 'sd-lld-patterns-q4',
          kind: 'choice',
          level: 3,
          prompt: "You made ParkingLot a Singleton. The interviewer asks: 'Why might I push back on that?'",
          options: [
            { text: 'It is hidden global mutable state: tests cannot use a fresh lot, and dependencies are invisible; create one instance at startup and inject it', correct: true, why: 'You keep "only one lot" as a wiring decision without the testing and coupling costs.' },
            { text: 'Singletons are not allowed in Java', why: 'They are allowed (enum singletons, for example). The objection is design quality.' },
            { text: 'A Singleton cannot have methods', why: 'It can have any methods. The cost is global state and hidden coupling.' },
          ],
        },
      ],
      minutes: 16,
    },
    // ─────────────────────────────────────────────────────────────────────────
    {
      id: 'sd-lld-parking-lot',
      title: 'Worked design: parking lot',
      hook: 'The most common LLD prompt: clarify, model spots, vehicles and tickets, plug in fee and assignment strategies, and implement park and unpark.',
      explain: {
        story: {
          body: [
            'Start by clarifying, because "parking lot" is vague on purpose. Ask: how many floors and entrances, which vehicle types, which spot sizes, how pricing works, whether you need a free-spot display. A typical scope: several floors, motorcycle, compact and large spots, motorcycles, cars and trucks, tickets at entry, hourly fees at exit.',
            'Entities fall out of the nouns: ParkingLot, Floor, ParkingSpot, Vehicle, Ticket, plus strategies for the parts that vary, FeeStrategy and SpotFinder. Keep Vehicle simple (a plate and a type enum); subclasses per vehicle add little unless behaviour differs.',
            'The core behaviour is two methods. park(vehicle) finds a fitting free spot, occupies it and issues a ticket. unpark(plate) frees the spot and computes the fee. Everything else is supporting cast.',
          ],
          takeaway: 'Clarify scope, model nouns, put variation behind strategies, implement park and unpark.',
        },
        visual: {
          body: [
            'Draw the composition: a lot has floors, floors have spots. The lot holds the strategies and the map of active tickets.',
            'Write the fit rule next to the Vehicle box. It is a small table that drives the search order: try the smallest fitting size first so large spots stay free for trucks.',
          ],
          code: `ParkingLot 1 ── * Floor 1 ── * ParkingSpot { id, size, vehicle? }
   │
   ├── SpotFinder  «interface»   NearestToEntrance | SmallestFitFirst
   ├── FeeStrategy «interface»   HourlyFee | FlatDailyFee
   └── active: Map<plate, Ticket>     Ticket { id, plate, spot, entry }

Vehicle { plate, type }     VehicleType.fits():
  MOTORCYCLE → [MOTORCYCLE, COMPACT, LARGE]
  CAR        → [COMPACT, LARGE]
  TRUCK      → [LARGE]

EntryGate.issue(vehicle) → lot.park(...)   ExitGate.close(plate) → lot.unpark(...)`,
          takeaway: 'Lot → floors → spots; strategies on the side; a fit table drives search.',
        },
        math: {
          body: [
            'State the invariants: a spot holds at most one vehicle; a plate has at most one active ticket; free spots plus occupied spots equals total spots for each size; a fee is never negative.',
            'Complexity matters once the lot is big. Scanning every spot is O(S) per park. Keeping one queue of free spots per size makes park and unpark O(1); a TreeSet ordered by distance to the entrance gives O(log S) if "nearest spot" is a requirement.',
          ],
          formula: 'invariants\n  occupied(spot) ≤ 1 vehicle\n  activeTickets(plate) ≤ 1\n  free(size) + occupied(size) = total(size)\nfind spot: scan O(S) | free queue per size O(1) | TreeSet by distance O(log S)',
          takeaway: 'Free collections per size turn a scan into O(1).',
        },
        example: {
          body: [
            'Core implementation. The constructor fills one free queue per spot size. park tries each fitting size, smallest first, and issues a ticket; unpark removes the ticket, frees the spot and asks the fee strategy for the charge.',
            'Name the edge cases out loud: the lot is full (throw a specific exception the gate turns into a "Full" sign), the same plate tries to park twice, an unknown ticket at exit. Concurrency across gates is the usual follow-up (see the thread-safety concept).',
          ],
          code: `public class ParkingLot {
  private final Map<SpotSize, Deque<ParkingSpot>> free = new EnumMap<>(SpotSize.class);
  private final Map<String, Ticket> active = new HashMap<>();   // plate -> ticket
  private final FeeStrategy fees;                                // set in constructor
  public Ticket park(Vehicle v, Instant now) {
    if (active.containsKey(v.plate())) throw new IllegalStateException("already parked");
    for (SpotSize size : v.type().fits()) {                  // smallest fit first
      ParkingSpot spot = free.get(size).poll();
      if (spot == null) continue;
      spot.assign(v);
      Ticket t = new Ticket(UUID.randomUUID().toString(), v.plate(), spot, now);
      active.put(v.plate(), t);
      return t;
    }
    throw new LotFullException(v.type());
  }

  public long unpark(String plate, Instant now) {
    Ticket t = active.remove(plate);
    if (t == null) throw new NoSuchElementException(plate);
    t.spot().release();
    free.get(t.spot().size()).offer(t.spot());
    return fees.feeCents(Duration.between(t.entry(), now));
  }
}`,
          takeaway: 'Free queues per size, a ticket map, and a fee strategy at exit.',
          task: {
            title: 'Design a parking lot',
            problem: 'Park a vehicle in the smallest free spot that fits it and issue a ticket, and when the plate leaves, free its spot and return the fee for the stay.',
            result: 'A plate holds one ticket and spot at a time; unpark frees that spot and returns its fee.',
          },
        },
      },
      checks: [
        {
          id: 'sd-lld-parking-lot-q1',
          kind: 'choice',
          level: 2,
          prompt: 'Where should the parking fee calculation live?',
          options: [
            { text: 'In a FeeStrategy injected into the lot or exit gate', correct: true, why: 'Pricing changes for business reasons independent of vehicles or spots, so it gets its own swappable class.' },
            { text: 'In an overridden fee() method on Car, Truck and Motorcycle subclasses', why: 'Weekend or monthly pricing would then require editing every vehicle class. Pricing is not a property of the vehicle.' },
            { text: 'In ParkingSpot, since the spot knows its size', why: 'The spot would then change whenever pricing changes, giving it two responsibilities.' },
          ],
        },
        {
          id: 'sd-lld-parking-lot-q2',
          kind: 'choice',
          level: 2,
          prompt: 'The lot has 20,000 spots and park() scans all of them to find a free one. What is the standard improvement?',
          options: [
            { text: 'Keep a collection of free spots per size, so park polls one and unpark returns it, both O(1)', correct: true, why: 'You trade a little bookkeeping for constant-time allocation, and the free count per size comes for free.' },
            { text: 'Cache the result of the last scan', why: 'The result is stale as soon as any car arrives or leaves.' },
            { text: 'Scan floors in parallel threads', why: 'That adds concurrency bugs to fix an algorithmic problem.' },
          ],
        },
        {
          id: 'sd-lld-parking-lot-q3',
          kind: 'choice',
          level: 3,
          prompt: "The interviewer adds: 'Next month some spots get EV chargers, and electric cars should prefer them.' What change keeps your design open/closed?",
          options: [
            { text: 'Give ParkingSpot a set of features (such as EV_CHARGER) and add a SpotFinder strategy that prefers charger spots for electric vehicles', correct: true, why: 'Existing classes gain a field, and the new behaviour arrives as a new strategy instead of edits throughout the code.' },
            { text: 'Create ElectricCompactSpot, ElectricLargeSpot and ElectricMotorcycleSpot subclasses', why: 'Each new feature would multiply spot subclasses by sizes. Composition handles it with one feature set.' },
            { text: 'Add an if (vehicle is electric) branch inside park()', why: 'It works once, but every future rule becomes another branch in the same method.' },
          ],
        },
        {
          id: 'sd-lld-parking-lot-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Two entry gates call park() at the same moment and both cars are assigned spot C-12. Where is the bug?',
          options: [
            { text: 'Finding and occupying a spot is a check-then-act sequence on shared state with no synchronization', correct: true, why: 'Both threads see C-12 as free before either marks it taken. The find-and-take must be atomic.' },
            { text: 'UUID ticket IDs can collide', why: 'Random UUID collisions are negligible. The shared spot is the race.' },
            { text: 'EnumMap is too slow', why: 'Speed is not the problem. Unsynchronized access to shared mutable state is.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'sd-lld-parking-lot-r1',
          prompt: 'Design a parking lot. Walk me through your requirements and class design before you write code.',
          seconds: 150,
          outline: [
            'Clarifying questions: floors, vehicle types, spot sizes, pricing, display',
            'Entities: ParkingLot, Floor, ParkingSpot, Vehicle, Ticket',
            'Fit rule: which vehicle fits which spot, smallest fit first',
            'Strategies for what varies: FeeStrategy, SpotFinder',
            'Core methods park and unpark, with free-spot collections per size',
            'Edge cases and the concurrency follow-up',
          ],
          model:
            "Before I draw classes I'd like to confirm scope. I'll assume a lot with several floors and a few entrances and exits; three vehicle types, motorcycles, cars and trucks; three spot sizes; a ticket issued at entry; and an hourly fee paid at exit. I'll leave reservations and payments processing out unless you want them.\n\nThe entities come from those nouns. ParkingLot owns a list of Floors, each Floor owns ParkingSpots, and a spot has an ID, a size and the vehicle currently in it, if any. Vehicle is just a plate and a type enum; I don't think it needs subclasses, because the only thing that differs by type is which spots it fits, and that's a small table on the enum: motorcycles fit anything, cars fit compact or large, trucks only large. I'll search smallest fit first so large spots stay free for trucks.\n\nTicket holds an ID, the plate, the spot and the entry time. The parts likely to change go behind interfaces: a FeeStrategy, so weekend or monthly pricing is a new class, and a SpotFinder, in case we later want nearest-to-entrance or EV-charger preference.\n\nThe core methods are park, which finds a fitting free spot, occupies it and returns a ticket, and unpark, which frees the spot and returns the fee. To avoid scanning every spot, I'll keep a queue of free spots per size, which makes both operations constant time.\n\nEdge cases I'll handle: lot full, the same plate parking twice, an unknown ticket at exit. And since several gates can call park at once, finding and taking a spot has to be atomic. Should I start coding park and unpark?",
          pitfalls: [
            'Coding before asking a single clarifying question',
            'A deep Vehicle subclass tree that adds nothing',
            'Pricing logic spread across vehicle classes',
          ],
          followUps: ['How do you make park() thread-safe across several gates?', 'How would you add reservations?', 'How would you show the free-spot count on each floor\'s display?'],
        },
      ],
      minutes: 22,
    },
    // ─────────────────────────────────────────────────────────────────────────
    {
      id: 'sd-lld-cache',
      title: 'Worked design: LRU and LFU caches',
      hook: 'O(1) get and put by pairing a hash map with a doubly linked list (LRU) or with frequency buckets (LFU).',
      explain: {
        story: {
          body: [
            'An LRU cache is a desk with limited space. Whatever you touched most recently goes on top of the pile; when the desk is full, the thing at the bottom, untouched the longest, goes back to the shelf.',
            'You need two abilities at once: find any item instantly (a hash map) and move any item to the top or drop the bottom item instantly (a doubly linked list). Each alone is O(n) at one of those jobs; together everything is O(1).',
            'LFU evicts the least frequently used item instead, breaking ties by recency. It suits workloads where a few keys stay popular for a long time, but it is slower to adapt when popularity shifts.',
          ],
          takeaway: 'Hash map for lookup, linked list for order.',
        },
        visual: {
          body: [
            'For LRU draw a map whose values point into a doubly linked list with sentinel head and tail nodes. A get moves the node to the head; a put at capacity removes the node before the tail.',
            'For LFU draw a map from key to (value, frequency) and a second map from frequency to an ordered set of keys, plus a minFreq pointer. Eviction takes the oldest key in the minFreq bucket.',
          ],
          code: `LRU
  map: key -> node
  HEAD ⇄ [k3] ⇄ [k1] ⇄ [k7] ⇄ TAIL
         most recent      least recent (evict)

LFU
  keyToEntry:  k3 -> (v, 5)   k1 -> (v, 2)   k7 -> (v, 1)   k9 -> (v, 1)
  freqToKeys:  1 -> {k7, k9}   2 -> {k1}   5 -> {k3}      minFreq = 1
  evict: first (oldest) key in freqToKeys[minFreq] → k7`,
          takeaway: 'LRU: one list. LFU: a list per frequency plus minFreq.',
        },
        math: {
          body: [
            'LRU: get and put are O(1) time; space is O(capacity). A doubly linked list matters because removing an arbitrary node needs its predecessor, which a singly linked list can only find in O(n).',
            'LFU in O(1): on each access move the key from bucket f to bucket f + 1, and if f was minFreq and that bucket is now empty, increment minFreq. A brand-new key always has frequency 1, so inserting resets minFreq to 1. LinkedHashSet buckets keep insertion order, which gives the recency tie-break.',
          ],
          code: `void touch(K key) {                         // on get, or put of an existing key
  int f = freq.get(key);
  buckets.get(f).remove(key);
  if (f == minFreq && buckets.get(f).isEmpty()) minFreq++;
  freq.put(key, f + 1);
  buckets.computeIfAbsent(f + 1, x -> new LinkedHashSet<>()).add(key);
}

K victim() {                                // least frequent, then least recent
  return buckets.get(minFreq).iterator().next();
}`,
          takeaway: 'minFreq only rises by one on access and resets to 1 on insert.',
        },
        example: {
          body: [
            'In Java the fastest correct answer is LinkedHashMap in access order with removeEldestEntry. Say that first, then offer to implement the map plus linked list by hand, since many interviewers ask for it.',
            'Class design matters in an LLD round: expose a Cache<K, V> interface, keep the eviction policy behind it (LRU and LFU are two strategies), and state that this class is not thread-safe. In access-order mode even get() rewires the list, so concurrent reads need a lock too.',
          ],
          code: `public class LruCache<K, V> {
  private final int capacity;
  private final LinkedHashMap<K, V> map;

  public LruCache(int capacity) {
    this.capacity = capacity;
    this.map = new LinkedHashMap<>(16, 0.75f, true) {         // true = access order
      @Override
      protected boolean removeEldestEntry(Map.Entry<K, V> eldest) {
        return size() > LruCache.this.capacity;               // evict least recent
      }
    };
  }

  public V get(K key) { return map.get(key); }                 // also marks key as most recent
  public void put(K key, V value) { map.put(key, value); }
}`,
          takeaway: 'Lead with LinkedHashMap, be ready to hand-roll the list.',
          task: {
            title: 'LRU cache',
            problem: 'Build a key-value cache with a fixed capacity that, when a new key would exceed it, drops the key used least recently. Reading a key counts as using it.',
            given: 'new LruCache<>(2); put("a", 1); put("b", 2); get("a"); put("c", 3); get("b")',
            result: 'get("a") returns 1; b is evicted, so get("b") returns null',
          },
        },
      },
      checks: [
        {
          id: 'sd-lld-cache-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which pair of structures gives O(1) get and put for an LRU cache?',
          options: [
            { text: 'A hash map from key to node, plus a doubly linked list ordered by recency', correct: true, why: 'The map finds the node in O(1); the list moves or removes it in O(1).' },
            { text: 'A hash map plus a sorted array of timestamps', why: 'Updating a sorted array on every access is O(n).' },
            { text: 'A min-heap keyed by last access time', why: 'A heap gives O(log n), and updating an arbitrary element needs extra indexing.' },
          ],
        },
        {
          id: 'sd-lld-cache-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Why does the LRU list need to be doubly linked?',
          options: [
            { text: 'Removing a node from the middle requires updating its predecessor, which a singly linked list can only reach by walking from the head', correct: true, why: 'With a prev pointer, unlinking any node the map points to is O(1).' },
            { text: 'So the list can be traversed in both directions when printing', why: 'Printing is irrelevant. O(1) unlinking is the reason.' },
            { text: 'Java has no singly linked list', why: 'You could write one. It just cannot unlink an arbitrary node in O(1).' },
          ],
        },
        {
          id: 'sd-lld-cache-q3',
          kind: 'choice',
          level: 3,
          prompt: "Your LRU wraps an access-ordered LinkedHashMap. The interviewer says: 'Many threads only call get(), so no lock is needed, right?'",
          options: [
            { text: 'Wrong: in access-order mode get() moves the entry to the end of the list, so concurrent gets mutate shared state and can corrupt it', correct: true, why: 'Reads are writes to the recency order. Guard get and put with the same lock, or use a concurrent cache library such as Caffeine.' },
            { text: 'Right: reads never modify a map', why: 'That holds for HashMap, but an access-ordered LinkedHashMap relinks nodes on every get.' },
            { text: 'Right, as long as the map is declared final', why: 'final makes the reference fixed, not the object\'s internal state thread-safe.' },
          ],
        },
        {
          id: 'sd-lld-cache-q4',
          kind: 'choice',
          level: 2,
          prompt: 'In an O(1) LFU cache, you insert a brand-new key. What is minFreq afterwards?',
          options: [
            { text: '1', correct: true, why: 'A new key has been used once, and no key can have a lower frequency, so minFreq resets to 1.' },
            { text: 'Unchanged', why: 'If minFreq was, say, 4, the new key at frequency 1 is now the least frequent, so minFreq must change.' },
            { text: 'minFreq + 1', why: 'That is the rule when the minFreq bucket empties on an access, not on an insert.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'sd-lld-cache-r1',
          prompt: 'Before you code it, explain how you would build an LRU cache with O(1) get and put.',
          seconds: 90,
          outline: [
            'Restate the contract: capacity, get, put, evict least recently used',
            'Hash map from key to node for O(1) lookup',
            'Doubly linked list with sentinels for O(1) move and remove',
            'Walk through get and put at capacity',
            'Mention LinkedHashMap as the library shortcut and thread safety',
          ],
          model:
            "So the cache has a fixed capacity, get returns a value or null, put inserts or updates, and when we're over capacity we evict the least recently used key. Both operations should be O(1).\n\nI'll combine two structures. A hash map from key to a node gives O(1) lookup. The nodes form a doubly linked list ordered by recency, with sentinel head and tail nodes so I never special-case an empty list. Most recent sits next to the head, least recent next to the tail.\n\nOn get, I look up the node, unlink it and reinsert it after the head, which is O(1) because each node has prev and next pointers. On put of an existing key, I update the value and do the same move. On put of a new key, I create a node, add it after the head and put it in the map; if size now exceeds capacity, I remove the node before the tail and delete its key from the map, which is why the node stores its key.\n\nIn production Java I'd use LinkedHashMap with access order and removeEldestEntry, which does exactly this. And it isn't thread-safe: even get changes the order, so I'd guard both methods with one lock if it's shared. Shall I code the manual version?",
          pitfalls: [
            'Using a singly linked list and missing the O(1) removal problem',
            'Forgetting to store the key in the node, so eviction cannot clean up the map',
            'Claiming reads are thread-safe',
          ],
          followUps: ['How would you make it thread-safe with good throughput?', 'How would you change it to LFU?', 'How would you add a TTL per entry?'],
        },
      ],
      minutes: 20,
    },
    // ─────────────────────────────────────────────────────────────────────────
    {
      id: 'sd-lld-elevator',
      title: 'Worked design: elevator with the State pattern',
      hook: 'Model each car as a state machine, keep stops in sorted sets, and put dispatching behind a strategy.',
      explain: {
        story: {
          body: [
            'An elevator does different things with the same input depending on its mode. A floor request while idle starts the car moving; the same request while moving up just adds a stop; while doors are open it waits; in maintenance it is ignored. Coding that as a mode enum with switches in every method turns into spaghetti fast.',
            'The State pattern gives each mode its own class implementing the same event methods: onRequest, onArrive, onDoorTimer. Each state handles the events that make sense and decides the next state. Adding Maintenance becomes one new class.',
            'Keep two concerns apart: each car\'s state machine, and the dispatcher that decides which car answers a hall call. The dispatcher is a Strategy (nearest car, least loaded, zoning), so you can change the policy without touching the cars.',
          ],
          takeaway: 'Car = State machine; choosing a car = Strategy.',
        },
        visual: {
          body: [
            'Draw the states as circles with labelled arrows. Idle goes to MovingUp or MovingDown on a request, moving states go to DoorsOpen on arriving at a stop, and DoorsOpen goes back to moving or to Idle when the door timer fires.',
            'Beside it, draw ElevatorSystem holding a Dispatcher and a list of cars. Each car keeps its current floor, direction, current state and stops in sorted sets.',
          ],
          code: `             request above / below
   IDLE ───────────────────────────► MOVING_UP | MOVING_DOWN
    ▲                                     │ arrive at a stop
    │ door timer, no stops left           ▼
    └────────────────────────────── DOORS_OPEN
                                          │ door timer, stops remain
                                          └──────────► MOVING_UP | MOVING_DOWN
   any state ── fault ──► MAINTENANCE (ignores requests)

ElevatorSystem ── Dispatcher «Strategy»: Nearest | LeastLoaded | Zoned
      └── ElevatorCar[ ] { floor, direction, state: ElevatorState,
                           upStops: TreeSet<Integer>, downStops: TreeSet<Integer> }`,
          takeaway: 'Draw the state machine first; the classes follow from it.',
        },
        math: {
          body: [
            'Scheduling uses the LOOK algorithm (a SCAN variant borrowed from disk scheduling): keep moving in the current direction, serving stops, until none remain ahead, then reverse. Serving the nearest request first sounds efficient but can starve a far floor while nearby requests keep arriving.',
            'With stops in a TreeSet, the next stop going up is ceiling(floor) and going down is floor(floor), each O(log n). Invariants to state: doors never open while moving; the car moves only with doors closed; direction is UP only while a stop exists above.',
          ],
          formula: 'next stop up   = upStops.ceiling(currentFloor)     O(log n)\nnext stop down = downStops.floor(currentFloor)     O(log n)\nLOOK: serve all stops ahead, then reverse; no starvation\ninvariant: doorsOpen ⇒ not moving',
          takeaway: 'LOOK prevents starvation; TreeSet finds the next stop in O(log n).',
        },
        example: {
          body: [
            'The state interface and two states. Each state handles every event, often by ignoring it, which is exactly where the invariants live: MovingUp has no path that opens the doors except arriving at a stop.',
            'DoorsOpen (not shown) waits for the door timer and then chooses MovingUp, MovingDown or Idle depending on remaining stops. Maintenance ignores everything except a reset.',
          ],
          code: `interface ElevatorState {
  void onRequest(ElevatorCar car, int floor);
  void onArrive(ElevatorCar car);          // reached the next floor
  void onDoorTimer(ElevatorCar car);
}

final class Idle implements ElevatorState {
  public void onRequest(ElevatorCar car, int floor) {
    car.addStop(floor);
    if (floor == car.floor()) car.setState(new DoorsOpen());
    else car.setState(floor > car.floor() ? new MovingUp() : new MovingDown());
  }
  public void onArrive(ElevatorCar car) { }            // not moving: ignore
  public void onDoorTimer(ElevatorCar car) { }
}

final class MovingUp implements ElevatorState {
  public void onRequest(ElevatorCar car, int floor) { car.addStop(floor); }
  public void onArrive(ElevatorCar car) {
    car.moveOneFloor(+1);
    if (car.hasStopAt(car.floor())) car.setState(new DoorsOpen());
  }
  public void onDoorTimer(ElevatorCar car) { }         // doors are closed while moving
}`,
          takeaway: 'Each state handles every event; the transitions encode the rules.',
          task: {
            title: 'Elevator controller',
            problem: 'Move an elevator car through requests and floor arrivals so that its doors open only when it is stopped at a requested floor.',
            given: 'Idle car at floor 1: onRequest(car, 3), then onArrive(car) twice',
            result: 'MovingUp after the request, still MovingUp at floor 2, DoorsOpen at floor 3',
          },
        },
      },
      checks: [
        {
          id: 'sd-lld-elevator-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What does the State pattern buy you in the elevator design?',
          options: [
            { text: 'Each mode\'s behaviour lives in its own class, so adding a mode means adding a class instead of editing switches in every method', correct: true, why: 'Behaviour and transitions per mode stay together, and illegal actions simply have no code path.' },
            { text: 'It makes the elevator move faster', why: 'Patterns organize code. Movement speed is a hardware concern.' },
            { text: 'It guarantees thread safety', why: 'State says nothing about concurrency. Event handling still needs to be serialized.' },
          ],
        },
        {
          id: 'sd-lld-elevator-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which split of patterns fits a building with six elevator cars?',
          options: [
            { text: 'State for each car\'s modes, Strategy for the dispatcher that picks which car answers a hall call', correct: true, why: 'Modes change by events (State); the dispatch policy is a swappable algorithm (Strategy).' },
            { text: 'Strategy for car modes, State for the dispatcher', why: 'Reversed. Car modes transition themselves; the dispatch policy is chosen by configuration.' },
            { text: 'One Singleton controller with a large switch statement', why: 'That centralizes everything into the spaghetti the patterns are meant to avoid.' },
          ],
        },
        {
          id: 'sd-lld-elevator-q3',
          kind: 'choice',
          level: 3,
          prompt: "You proposed serving the nearest requested floor next. The interviewer asks: 'What goes wrong at rush hour?'",
          options: [
            { text: 'A far floor can starve while nearby requests keep arriving; LOOK, which finishes the current direction before reversing, bounds the wait', correct: true, why: 'Nearest-first optimizes each step but not fairness. LOOK guarantees every stop is reached within one sweep.' },
            { text: 'Nothing; nearest-first is always optimal', why: 'It is greedy and can delay one passenger indefinitely.' },
            { text: 'The car will exceed its weight limit', why: 'Load limits are a separate check. The scheduling flaw is starvation.' },
          ],
        },
        {
          id: 'sd-lld-elevator-q4',
          kind: 'choice',
          level: 2,
          prompt: 'The building wants a maintenance mode in which a car ignores all requests until reset. With the State pattern, what changes?',
          options: [
            { text: 'Add a Maintenance state whose handlers ignore requests, plus a transition into it on a fault or command', correct: true, why: 'Open/closed in action: one new class and one transition, with no edits to the other states\' logic.' },
            { text: 'Add an if (inMaintenance) return; to every method of every state', why: 'That scatters one mode across all classes, which the pattern is meant to prevent.' },
            { text: 'Delete the car object and recreate it after maintenance', why: 'You would lose its floor and pending stops, and other components would hold stale references.' },
          ],
        },
      ],
      minutes: 18,
    },
    // ─────────────────────────────────────────────────────────────────────────
    {
      id: 'sd-lld-vending-machine',
      title: 'Worked design: vending machine',
      hook: 'A State-pattern machine plus careful money handling: integer cents, change you can actually make, and refunds.',
      explain: {
        story: {
          body: [
            'A vending machine is the cleanest State problem: Idle (no money), HasMoney (coins inserted, waiting for a selection), Dispensing, and OutOfService. Insert a coin while Idle and it moves to HasMoney; select while Idle and it only shows prices.',
            'The interviewer is also testing money handling. Store money as integer cents, never as double. Check that you can make change before you dispense, or the customer gets the snack and loses their change. Cancel must always refund the balance.',
            'Entities: VendingMachine (current state, balance, inventory, coin box), Slot (product, price, count), Product, Coin (an enum with a cent value), and CoinInventory (coins on hand, makeChange).',
          ],
          takeaway: 'States for the flow; integer cents and a change check for the money.',
        },
        visual: {
          body: [
            'Draw the four states and their arrows. The interesting arrow is HasMoney to Dispensing, guarded by three conditions: the slot is in stock, the balance covers the price, and the machine can make the change.',
          ],
          code: `IDLE ── insertCoin ──► HAS_MONEY ── insertCoin ──► HAS_MONEY  (balance += coin)
  ▲                       │ select(code) when stock > 0
  │ cancel → refund       │   and balance ≥ price and change is possible
  │                       ▼
  └──────────────── DISPENSING ── product + change out, balance = 0 ──► IDLE
any ── fault or all slots empty ──► OUT_OF_SERVICE

VendingMachine { state, balanceCents, slots: Map<String, Slot>, coinBox: CoinInventory }
Slot { product, priceCents, count }      Coin { QUARTER(25), DIME(10), NICKEL(5) }`,
          takeaway: 'The guarded arrow into Dispensing is where bugs hide.',
        },
        math: {
          body: [
            'Floating point cannot represent most decimal fractions: in Java 0.1 + 0.2 == 0.3 is false. Integer cents (or BigDecimal) keep money exact.',
            'Greedy change-making (largest coin first) is optimal for canonical coin systems such as US coins, but not in general: with coins {1, 3, 4} and 6 cents, greedy gives 4 + 1 + 1 (three coins) while 3 + 3 uses two. A machine also has limited coins on hand, so makeChange must respect counts and may fail; dynamic programming over the amount handles any coin set.',
            'Invariants: balance ≥ 0; money in = price + change out for every sale; stock never goes negative.',
          ],
          formula: '0.1 + 0.2 == 0.3  → false (double);  10 + 20 == 30 → true (cents)\ngreedy {25,10,5,1}: optimal (canonical)\ngreedy {1,3,4}, 6 → 4+1+1 (3 coins); optimal 3+3 (2 coins)\ninvariant per sale: inserted = price + change',
          takeaway: 'Integer cents, and never assume change can be made.',
        },
        example: {
          body: [
            'The HasMoney state carries most of the logic. It checks stock, then the price, then whether change can be made, and only then moves to Dispensing. Every failed check leaves the machine in HasMoney so the customer can choose again or cancel.',
          ],
          code: `final class HasMoney implements VendingState {
  public void insertCoin(VendingMachine m, Coin c) { m.addBalance(c.cents()); }

  public void select(VendingMachine m, String code) {
    Slot slot = m.slot(code);
    if (slot == null || slot.count() == 0) { m.show("Sold out"); return; }
    long change = m.balanceCents() - slot.priceCents();
    if (change < 0) { m.show("Insert " + (-change) + " more cents"); return; }
    Optional<List<Coin>> coins = m.coinBox().makeChange(change);
    if (coins.isEmpty()) { m.show("Exact change only"); return; }
    m.setState(new Dispensing());
    slot.decrement();
    m.dispense(slot.product(), coins.get());       // product and change out, balance = 0
    m.setState(new Idle());
  }

  public void cancel(VendingMachine m) {
    m.refundBalance();
    m.setState(new Idle());
  }
}`,
          takeaway: 'Check stock, price and change before any irreversible step.',
          task: {
            title: 'Vending machine selection',
            problem: 'Once money is in, handle a product choice: hand out the product and change only if it is in stock, fully paid for and change can be given; otherwise say why and let the customer choose again.',
            given: '100 cents in; select("A1"), A1 costs 75 cents with 3 left, and 25 cents of change is available',
            result: 'Dispenses A1 and 25 cents change; A1 has 2 left; balance 0; state Idle',
          },
        },
      },
      checks: [
        {
          id: 'sd-lld-vending-machine-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Why store the balance as a long number of cents instead of a double number of dollars?',
          options: [
            { text: 'Doubles cannot represent most decimal fractions exactly, so sums drift; integer cents are exact', correct: true, why: 'In Java 0.1 + 0.2 is 0.30000000000000004. Money must be exact.' },
            { text: 'long is faster than double', why: 'Speed is not the point. Exactness is.' },
            { text: 'Coins cannot be fractional', why: 'True but beside the point. Prices and balances still need exact arithmetic.' },
          ],
        },
        {
          id: 'sd-lld-vending-machine-q2',
          kind: 'choice',
          level: 2,
          prompt: 'When should the machine check that it can make change?',
          options: [
            { text: 'Before dispensing the product, and refuse the sale (exact change only) if it cannot', correct: true, why: 'After the product drops the sale is irreversible, so every check must come first.' },
            { text: 'After dispensing, returning whatever coins it has', why: 'The customer is shortchanged, and the invariant inserted = price + change breaks.' },
            { text: 'Never; machines always have enough coins', why: 'Coin tubes run empty in practice, and interviewers ask about exactly this.' },
          ],
        },
        {
          id: 'sd-lld-vending-machine-q3',
          kind: 'choice',
          level: 3,
          prompt: "A machine uses coins worth 1, 3 and 4 credits, and you wrote greedy change-making. The interviewer asks: 'Is greedy correct here?'",
          options: [
            { text: 'No: for 6, greedy gives 4 + 1 + 1 while 3 + 3 uses fewer coins; this coin system is not canonical, so use dynamic programming', correct: true, why: 'Greedy is only optimal for canonical systems such as US coins. DP over the amount works for any coin set.' },
            { text: 'Yes, greedy is always optimal for change-making', why: 'The 1, 3, 4 counterexample shows it is not.' },
            { text: 'Yes, as long as the coins are sorted', why: 'Sorting is part of greedy. It does not fix non-canonical coin sets.' },
          ],
        },
        {
          id: 'sd-lld-vending-machine-q4',
          kind: 'choice',
          level: 2,
          prompt: 'A customer presses a product button while the machine is Idle with no money inserted. With the State pattern, what should happen?',
          options: [
            { text: 'Idle.select() shows the product\'s price and the machine stays Idle', correct: true, why: 'Every state handles every event. Idle answers select with information, not a transition.' },
            { text: 'Throw an exception because select is only valid in HasMoney', why: 'Users press buttons in any order. Exceptions for normal input make the machine fragile.' },
            { text: 'Dispense the product and record a debt', why: 'That breaks the money invariant: inserted must cover price plus change.' },
          ],
        },
      ],
      minutes: 16,
    },
    // ─────────────────────────────────────────────────────────────────────────
    {
      id: 'sd-lld-concurrency',
      title: 'Thread safety in LLD',
      hook: 'Handle the follow-up "now several threads call this at once": find the compound actions, make them atomic, and pick the simplest lock that is fast enough.',
      explain: {
        story: {
          body: [
            'Two clerks look at the same seat chart, both see seat 12 free, and both sell it. That is a check-then-act race: each step is fine alone, but another thread can slip in between the check and the act.',
            'A race needs three ingredients: shared state, at least one writer, and no coordination. Remove any one and it disappears. In LLD you usually keep the shared state and add coordination: a lock, an atomic operation, or a concurrent collection whose single methods do the whole compound action.',
            'The trap is thinking thread-safe collections make your code thread-safe. Each ConcurrentHashMap call is atomic, but "if absent then put" written as two calls is not. Look for compound actions, not individual calls.',
          ],
          takeaway: 'Find the check-then-act and make it one atomic step.',
        },
        visual: {
          body: [
            'Draw two thread timelines side by side and interleave their steps. The broken version shows both threads reading spot C-12 as free before either writes. The fixed version replaces "find, then take" with one atomic poll from a concurrent queue, so each spot goes to exactly one thread.',
          ],
          code: `Broken: check-then-act
Gate A                          Gate B
spot = findFree()   -> C-12
                                spot = findFree()   -> C-12
C-12.assign(carA)
                                C-12.assign(carB)       ✗ two cars, one spot

Fixed: one atomic step
Gate A                          Gate B
spot = freeQueue.poll() -> C-12
                                spot = freeQueue.poll() -> C-13   ✓`,
          takeaway: 'Atomic take, not find-then-take.',
        },
        math: {
          body: [
            'A coarse lock (synchronized park and unpark) caps throughput at about 1 ÷ (time inside the lock). At 50 µs per call that is about 20,000 operations per second, far beyond any parking lot. Say this number: it shows you chose the simple option on purpose.',
            'Deadlock needs four conditions, and the practical one to break is circular wait: always acquire multiple locks in one global order (for example by ascending spot ID). A ReadWriteLock helps only when reads truly do not mutate; an access-ordered LRU mutates on every get, so it gains nothing.',
          ],
          formula: 'race = shared state + ≥1 writer + no coordination\ncoarse lock throughput ≈ 1 ÷ critical-section time   (50 µs → ~20,000 ops/s)\ndeadlock avoidance: acquire locks in a fixed global order\ncompound actions: putIfAbsent, computeIfAbsent, compareAndSet, poll',
          takeaway: 'Start coarse, measure, refine; never take locks in inconsistent order.',
        },
        example: {
          body: [
            'A thread-safe park with no explicit lock. ConcurrentLinkedDeque.poll is atomic, so each spot is handed to one thread. ConcurrentHashMap.putIfAbsent stops the same plate parking at two gates, and the spot goes back if that happens.',
            'The EnumMap itself is filled once in the constructor and only read afterwards; with a final field that is safely published. The equally valid interview answer is "make park and unpark synchronized", with the throughput math above to justify it.',
          ],
          code: `private final Map<SpotSize, ConcurrentLinkedDeque<ParkingSpot>> free;   // filled in constructor
private final ConcurrentHashMap<String, Ticket> active = new ConcurrentHashMap<>();

public Ticket park(Vehicle v, Instant now) {
  for (SpotSize size : v.type().fits()) {
    ParkingSpot spot = free.get(size).poll();          // atomic: one spot, one thread
    if (spot == null) continue;
    Ticket t = new Ticket(UUID.randomUUID().toString(), v.plate(), spot, now);
    if (active.putIfAbsent(v.plate(), t) != null) {    // same plate at two gates
      free.get(size).offerFirst(spot);                 // give the spot back
      throw new IllegalStateException("already parked: " + v.plate());
    }
    spot.assign(v);
    return t;
  }
  throw new LotFullException(v.type());
}`,
          takeaway: 'Atomic collection methods replace explicit locks for simple compound actions.',
          task: {
            title: 'Thread-safe parking',
            problem: 'Park vehicles while many gates call at the same time: no spot may go to two vehicles, and one plate arriving at two gates must get only one ticket.',
            result: 'Each spot goes to one vehicle; a plate at two gates gets one ticket, the other call throws.',
          },
        },
      },
      checks: [
        {
          id: 'sd-lld-concurrency-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What is a check-then-act race?',
          options: [
            { text: 'A thread checks a condition and acts on it, but another thread changes the state in between, so the action is based on a stale check', correct: true, why: 'Each step is fine alone. The gap between them is the bug, so the pair must be atomic.' },
            { text: 'Two threads computing the same value in parallel', why: 'Duplicate work is wasteful but not a race unless shared state is corrupted.' },
            { text: 'A thread waiting forever for a lock', why: 'That is deadlock or starvation, a different failure.' },
          ],
        },
        {
          id: 'sd-lld-concurrency-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Is this registration code thread-safe?',
          context: `ConcurrentHashMap<String, User> users = new ConcurrentHashMap<>();

void register(String email, User u) {
  if (!users.containsKey(email)) {
    users.put(email, u);
  }
}`,
          options: [
            { text: 'No: two threads can both see the key missing and both put; use users.putIfAbsent(email, u) and check its result', correct: true, why: 'Each call is atomic, but the pair is not. putIfAbsent does the check and the insert as one operation.' },
            { text: 'Yes, because ConcurrentHashMap is thread-safe', why: 'The collection is safe per call. Your two-call sequence is not.' },
            { text: 'Yes, as long as the map is final', why: 'final fixes the reference, not the atomicity of your logic.' },
          ],
        },
        {
          id: 'sd-lld-concurrency-q3',
          kind: 'choice',
          level: 3,
          prompt: "The interviewer asks: 'Reads dominate your LRU cache. Would a ReadWriteLock help?'",
          options: [
            { text: 'No: every get updates the recency order, so gets need exclusive access too; for real concurrency use lock striping or a library like Caffeine', correct: true, why: 'A read lock is only safe when reads do not mutate. In an LRU they do.' },
            { text: 'Yes: gets take the read lock and run in parallel', why: 'Parallel gets would relink the list concurrently and corrupt it.' },
            { text: 'Yes, but only with a fair lock', why: 'Fairness affects ordering among waiters, not whether mutating reads are safe.' },
          ],
        },
        {
          id: 'sd-lld-concurrency-q4',
          kind: 'choice',
          level: 2,
          prompt: 'moveCar(from, to) locks the source spot, then the destination. Two threads call moveCar(A, B) and moveCar(B, A) at once and both hang. Fix?',
          options: [
            { text: 'Always lock the two spots in a fixed global order, such as ascending spot ID', correct: true, why: 'Deadlock needs a cycle of waiting. A consistent order makes a cycle impossible.' },
            { text: 'Add Thread.sleep between the two lock calls', why: 'Sleeping changes timing but not the possibility of a cycle.' },
            { text: 'Make the spot fields volatile', why: 'volatile gives visibility, not mutual exclusion, and does nothing about lock order.' },
          ],
        },
        {
          id: 'sd-lld-concurrency-q5',
          kind: 'choice',
          level: 3,
          prompt: "You answer 'I'll make park and unpark synchronized.' The interviewer asks: 'Isn't that a bottleneck?' Best reply?",
          options: [
            { text: 'Each call holds the lock for tens of microseconds, so one lock supports thousands of operations per second, far beyond a lot\'s gate traffic; I would refine to per-size queues only if measurements showed contention', correct: true, why: 'Justifying the simple choice with numbers shows judgment, not a gap in knowledge.' },
            { text: 'Yes, so I would rewrite everything lock-free immediately', why: 'Lock-free code is harder to get right and buys nothing at a parking lot\'s scale.' },
            { text: 'No, synchronized has no cost in modern Java', why: 'It has a cost, mainly under contention. The point is that the cost is irrelevant at this scale.' },
          ],
        },
      ],
      minutes: 18,
    },
  ],
  boss: [
    {
      id: 'sd-lld-q1',
      kind: 'choice',
      level: 3,
      prompt: 'A vending machine must accept cash, card and mobile wallet. Which combination of patterns fits best?',
      options: [
        { text: 'State for the machine\'s modes (Idle, HasMoney, Dispensing) and Strategy for the payment method', correct: true, why: 'The lifecycle changes on events (State); how payment is taken is a swappable algorithm (Strategy).' },
        { text: 'Observer for payments and Singleton for the machine', why: 'Observer is for notifications, and a Singleton adds nothing to either problem.' },
        { text: 'One class with a switch over a payment-type string', why: 'Every new payment method would edit that switch, violating open/closed.' },
      ],
    },
    {
      id: 'sd-lld-q2',
      kind: 'choice',
      level: 3,
      prompt: 'In code review you find this in several classes. What is the best refactor?',
      context: `if (vehicle instanceof Truck) { size = SpotSize.LARGE; }
else if (vehicle instanceof Car) { size = SpotSize.COMPACT; }
else if (vehicle instanceof Motorcycle) { size = SpotSize.MOTORCYCLE; }`,
      options: [
        { text: 'Move the knowledge onto the type itself, such as VehicleType.fits(), so callers ask instead of checking classes', correct: true, why: 'Polymorphism or data on an enum replaces scattered type checks. A new vehicle type updates one place.' },
        { text: 'Replace instanceof with getClass().getName() comparisons', why: 'Same type switch, now with fragile strings.' },
        { text: 'Collect the if-chains into one static utility method', why: 'Better than five copies, but it is still a switch that grows with every type.' },
      ],
    },
    {
      id: 'sd-lld-q3',
      kind: 'choice',
      level: 2,
      prompt: 'An LFU cache with capacity 2 runs: put(1), put(2), get(1), put(3). Which key is evicted, and what does get(2) return afterwards?',
      options: [
        { text: 'Key 2 is evicted (frequency 1 versus key 1\'s frequency 2), so get(2) returns null', correct: true, why: 'After get(1), key 1 has frequency 2 and key 2 has frequency 1. Inserting key 3 evicts the least frequent, key 2.' },
        { text: 'Key 1 is evicted because it was inserted first', why: 'That is FIFO. LFU looks at use counts first, and key 1 was used twice.' },
        { text: 'Nothing is evicted because capacity is 2', why: 'Inserting a third key into a full cache of capacity 2 must evict one.' },
      ],
    },
    {
      id: 'sd-lld-q4',
      kind: 'choice',
      level: 3,
      prompt: 'You need one lazily created, thread-safe instance of a heavy configuration loader. Which approach is correct in Java?',
      options: [
        { text: 'The initialization-on-demand holder idiom (a static nested class holding the instance), or an enum singleton', correct: true, why: 'Class initialization is lazy and guaranteed thread-safe by the JVM, with no locking on later access.' },
        { text: 'Double-checked locking on a plain, non-volatile field', why: 'Without volatile, another thread can see a non-null reference to a partly constructed object.' },
        { text: 'A plain if (instance == null) instance = new Loader();', why: 'Two threads can both see null and create two instances.' },
      ],
    },
    {
      id: 'sd-lld-q5',
      kind: 'multi',
      level: 3,
      prompt: 'Floor display boards observe the parking lot and refresh whenever a spot changes. Which concerns should you raise? Select all that apply.',
      options: [
        { text: 'A slow observer called synchronously inside park() slows every car at the gate; notify asynchronously or keep observers trivial', correct: true, why: 'Observer callbacks run on the subject\'s thread unless you hand them off.' },
        { text: 'Observers that are never unsubscribed keep objects alive and leak memory', correct: true, why: 'The subject\'s listener list holds strong references until you remove them.' },
        { text: 'An observer that throws should not break park() for the driver', correct: true, why: 'Catch and log per observer so a display failure cannot fail the core operation.' },
        { text: 'Observer forces every display to poll the lot every second', why: 'Observer is the opposite of polling: the subject pushes changes.' },
      ],
    },
  ],
};
