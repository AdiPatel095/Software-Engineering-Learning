import type { Unit } from '../../types.ts';

export const networking: Unit = {
  id: 'fn-net',
  track: 'fundamentals',
  title: 'Networking for backend engineers',
  icon: 'NET',
  blurb: "From typing a URL to pixels on screen, plus the TCP, HTTP, auth and load-balancing facts interviewers probe.",
  concepts: [
    {
      id: 'fn-net-url',
      title: 'What happens when you type a URL',
      hook: "You will walk through DNS, TCP, TLS, HTTP and rendering in order, with the round trips counted, in under three minutes.",
      predict: {
        prompt: 'You type https://example.com and press Enter on a fresh laptop. Before the first byte of HTML arrives, roughly how many network round trips have happened?',
        options: ['One', 'Two or three', 'Four or more'],
        reveal: "On a cold start it is often four or more: DNS (at least one, often several hops), the TCP handshake (one), TLS 1.3 (one), then the HTTP request and response (one). That is why CDNs, connection reuse and HTTP/3 matter so much for latency.",
      },
      explain: {
        story: {
          body: [
            "Sending a letter to a company you have only heard of: first you look up their street address (DNS), then you call to confirm someone is there to receive mail (TCP handshake), then you agree on a secret code so no one can read it in transit (TLS). Only then do you send the actual request (HTTP), and they send back a document plus a list of other things to fetch.",
            "The browser then reads the document top to bottom, fetching stylesheets, scripts and images as it discovers them, builds a model of the page, and paints it. Every step has a cache that, when warm, lets you skip it.",
          ],
          takeaway: "Name lookup, connect, secure, request, render. Caches short-circuit each step.",
        },
        visual: {
          body: [
            "Draw the client on the left and servers on the right, with time flowing down. Each arrow pair is a round trip. Group them: DNS, TCP, TLS, HTTP.",
            "Mention where load balancers and CDNs sit: DNS often returns the address of a CDN edge or a load balancer, which terminates TLS and forwards to your app servers.",
          ],
          code: `browser                 resolver / servers
  | DNS: example.com A? ---> recursive resolver
  |                           -> root -> .com TLD -> authoritative
  | <--- 93.184.x.x (TTL 300)
  | TCP SYN ---------------> LB :443
  | <-------------- SYN-ACK
  | ACK + TLS ClientHello -->            (TLS 1.3: 1 RTT)
  | <---- ServerHello, cert, Finished
  | Finished + GET / ------> LB -> app server
  | <---- 200 OK, HTML
  | parse HTML -> fetch CSS/JS/img (reuse connection)
  | DOM + CSSOM -> layout -> paint`,
          takeaway: "Cold HTTPS on TCP: DNS + 1 RTT TCP + 1 RTT TLS 1.3 + 1 RTT request.",
        },
        math: {
          body: [
            "DNS: the browser cache, then the OS resolver cache, then a recursive resolver (ISP, 8.8.8.8, 1.1.1.1) which, if it has nothing cached, asks a root server, then the TLD servers, then the domain's authoritative server. Answers are cached for their TTL. Queries are usually UDP on port 53, falling back to TCP for large answers; DNS over HTTPS is common in browsers.",
            "TCP handshake: SYN, SYN-ACK, ACK, one round trip before data. TLS 1.3 adds one more round trip (TLS 1.2 needed two), and resumed sessions can send data with 0-RTT. The server's certificate is validated against trusted CAs and must match the hostname (SNI tells a shared server which certificate to present).",
            "HTTP: the browser sends GET / with headers (Host, cookies, Accept-Encoding). The response has a status, headers (Cache-Control, Set-Cookie, Content-Type) and a body. Rendering: parse HTML into the DOM, CSS into the CSSOM, combine into a render tree, compute layout, paint, composite. Synchronous scripts block parsing unless marked async or defer.",
          ],
          formula: "cold HTTPS (TCP + TLS 1.3) time to first byte ≈ DNS + 3 × RTT + server time\nwarm (connection reused) ≈ 1 × RTT + server time",
          takeaway: "Count the round trips; that number is what CDNs, keep-alive and QUIC attack.",
        },
        example: {
          body: [
            "Imagine a reporting dashboard, like the daily reports a chain's stores open each morning, opened by someone far from your servers. With an 80 ms RTT, a cold load costs DNS plus 240 ms of handshakes and request before your Go handler even starts.",
            "Fixes map to the steps: a CDN edge near the user shortens RTT for static assets; keep-alive and HTTP/2 reuse one connection for dozens of API calls; longer DNS TTLs avoid repeated lookups; and fewer, batched API calls avoid paying the request RTT many times.",
          ],
          code: `# See each phase from the command line
curl -o /dev/null -s -w \\
 "dns=%{time_namelookup} tcp=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total}" \\
 https://example.com/

# dig shows the DNS answer and TTL
dig example.com +noall +answer`,
          takeaway: "curl -w splits latency into DNS, connect, TLS and server time.",
        },
      },
      checks: [
        {
          id: 'fn-net-url-q1',
          kind: 'choice',
          level: 1,
          prompt: 'In what order do these happen when loading an HTTPS page for the first time?',
          options: [
            { text: 'DNS lookup, TCP handshake, TLS handshake, HTTP request', correct: true, why: "You need an IP to connect, a connection to negotiate TLS, and a secure channel before sending the request." },
            { text: 'TCP handshake, DNS lookup, TLS handshake, HTTP request', why: "You cannot open a TCP connection without the IP address DNS provides." },
            { text: 'DNS lookup, HTTP request, TLS handshake, TCP handshake', why: "HTTPS sends the request inside TLS, which runs over an established TCP connection." },
          ],
        },
        {
          id: 'fn-net-url-q2',
          kind: 'choice',
          level: 2,
          prompt: 'You move a service to a new IP and update the DNS A record. Some users still hit the old IP for an hour. Why?',
          options: [
            { text: 'Resolvers and clients cache the old answer until its TTL expires', correct: true, why: "If the old record had a 3600 s TTL, caches may keep it for up to an hour. Lower the TTL well before a migration." },
            { text: 'DNS changes require a server restart', why: "DNS is served by your DNS provider; your app servers are not involved." },
            { text: 'The TCP handshake caches the IP permanently', why: "TCP connections are to an IP, but new connections use whatever DNS returns. The caching is in DNS." },
          ],
        },
        {
          id: 'fn-net-url-q3',
          kind: 'choice',
          level: 2,
          prompt: 'RTT to the server is 100 ms. A fresh HTTPS connection over TCP with TLS 1.3 (DNS already cached) sends one GET. Roughly how long until the first response byte, ignoring server time?',
          options: [
            { text: 'About 300 ms', correct: true, why: "TCP handshake 1 RTT, TLS 1.3 1 RTT, request/response 1 RTT. With TLS 1.2 it would be about 400 ms." },
            { text: 'About 100 ms', why: "That is the cost on a warm, reused connection. A fresh one pays the handshakes first." },
            { text: 'About 600 ms', why: "That over-counts. TLS 1.3 needs a single round trip, and the client can send the request right after its Finished message." },
          ],
        },
        {
          id: 'fn-net-url-q4',
          kind: 'choice',
          level: 3,
          prompt: "The interviewer follows up: 'The HTML arrives quickly but the page stays blank for two seconds.' Where do you look?",
          options: [
            { text: 'Render-blocking resources: synchronous scripts and CSS in the head that must download and run before first paint', correct: true, why: "The browser cannot paint until blocking CSS and sync scripts are handled. Use defer/async, inline critical CSS, and check the waterfall in DevTools." },
            { text: 'DNS resolution', why: "DNS finished before the HTML could arrive. The delay is after the document is received." },
            { text: 'The TCP handshake', why: "The connection was already established to deliver the HTML." },
          ],
        },
      ],
      rehearse: [
        {
          id: 'fn-net-url-r1',
          prompt: 'Explain what happens when you type a URL into the browser and press Enter.',
          seconds: 180,
          outline: [
            'Parse URL; check browser, OS and resolver caches; DNS recursion root -> TLD -> authoritative; TTL',
            'TCP three-way handshake to the IP (often a load balancer or CDN edge)',
            'TLS handshake: certificate validation, SNI, key exchange; TLS 1.3 is 1 RTT',
            'HTTP request with headers and cookies; LB forwards to an app server; response with status, headers, body',
            'Rendering: DOM, CSSOM, layout, paint; subresources over the reused connection',
            'Where it gets faster: caching, keep-alive, HTTP/2 or 3, CDN',
          ],
          model: "First the browser parses the URL and needs an IP for the host. It checks its own DNS cache, then the operating system's, then asks a recursive resolver. If nothing is cached, the resolver walks from a root server to the .com servers to the domain's authoritative server, and the answer comes back with a TTL so everyone can cache it. Usually that IP is a CDN edge or a load balancer, not the app server itself. Next the browser opens a TCP connection with the three-way handshake, SYN, SYN-ACK, ACK, which costs one round trip. Because it's HTTPS, it then does a TLS handshake: the server presents a certificate the browser validates against trusted CAs and the hostname, they agree on keys, and with TLS 1.3 that's one more round trip. Now the browser sends the HTTP GET with headers like Host and cookies. The load balancer terminates TLS, picks a healthy backend, say a Go service, and that handler might hit Postgres before returning a response with a status code, headers like Cache-Control, and the HTML. The browser parses HTML into the DOM and CSS into the CSSOM, fetches scripts and images it discovers over the same connection, then does layout and paint. If I had to make it faster, I'd look at caching at each layer, connection reuse with HTTP/2 or HTTP/3, and putting static assets on a CDN close to users.",
          pitfalls: ['Skipping TLS or getting the order wrong', 'Spending two minutes on DNS and never reaching rendering', 'Not mentioning caches or the load balancer'],
          followUps: ['What changes with HTTP/3?', 'What if the DNS answer is stale?', 'Where would you add caching?', 'How does the browser know the certificate is valid?'],
        },
      ],
      minutes: 20,
    },
    {
      id: 'fn-net-tcp-udp',
      title: 'TCP vs UDP',
      hook: "You will explain what TCP guarantees and what it costs, when UDP is the right choice, and what TIME_WAIT and head-of-line blocking mean.",
      explain: {
        story: {
          body: [
            "TCP is registered mail with tracking: every package is numbered, the receiver confirms what arrived, missing ones are resent, and they are handed over in order. Reliable, but a lost package holds up everything behind it.",
            "UDP is dropping postcards in a mailbox: no setup, no confirmation, they might arrive out of order or not at all. That sounds bad until you are on a video call, where a late frame is worthless and you would rather skip it than wait.",
          ],
          takeaway: "TCP: reliable ordered stream with setup and recovery costs. UDP: fire-and-forget datagrams; the app decides what reliability it needs.",
        },
        visual: {
          body: [
            "Draw a TCP stream as numbered segments 1..5 with segment 3 lost. The receiver has 4 and 5 but cannot deliver them to the app until 3 is retransmitted. That stall is head-of-line blocking.",
            "Draw connection teardown: the side that closes first enters TIME_WAIT for 2 × MSL (commonly 60 s on Linux) so stray packets from the old connection die out.",
          ],
          code: `TCP:  [1][2][ X ][4][5]   app sees 1,2 ... waits ... 3,4,5
UDP:  [1][2][ X ][4][5]   app sees 1,2,4,5 (3 never arrives)

TCP header >= 20 bytes: seq, ack, window, flags (SYN/ACK/FIN/RST)
UDP header  =  8 bytes: src port, dst port, length, checksum`,
          takeaway: "TCP waits for the missing piece; UDP lets the app move on.",
        },
        math: {
          body: [
            "TCP provides: connection setup, ordered and reliable byte-stream delivery (sequence numbers, acks, retransmission), flow control (the receiver's advertised window) and congestion control (slow start, then back off on loss). It is a byte stream, so the app must frame messages itself (length prefix, delimiters, HTTP).",
            "UDP provides ports and a checksum, nothing more. Typical uses: DNS queries, VoIP and video, game state, metrics (StatsD), and QUIC, which builds reliability and encryption on top of UDP in user space.",
            "A connection is identified by the 4-tuple (src IP, src port, dst IP, dst port). A client opening many short-lived connections to one destination can exhaust ephemeral ports while old ones sit in TIME_WAIT; connection pooling and keep-alive avoid this.",
          ],
          formula: "TCP = ordered + reliable + flow control + congestion control (+1 RTT setup)\nUDP = ports + checksum\nconnection id = (srcIP, srcPort, dstIP, dstPort)",
          takeaway: "TCP is a stream, not messages. Framing is your protocol's job.",
        },
        example: {
          body: [
            "A Go service calling an internal API creates a new http.Client per request and never reuses connections. Under load it fails with 'connect: cannot assign requested address': ephemeral ports are exhausted because thousands of closed connections sit in TIME_WAIT.",
            "The fix is one shared http.Client (its Transport pools connections), always reading and closing response bodies so connections return to the pool, and tuning MaxIdleConnsPerHost (default 2) for a busy single upstream.",
          ],
          code: `// Shared, reused across requests
var client = &http.Client{
    Timeout: 5 * time.Second,
    Transport: &http.Transport{
        MaxIdleConns:        100,
        MaxIdleConnsPerHost: 50,
        IdleConnTimeout:     90 * time.Second,
    },
}

resp, err := client.Get(url)
if err != nil { return err }
defer resp.Body.Close()
io.Copy(io.Discard, resp.Body) // drain so the conn is reusable`,
          takeaway: "Reuse connections: cheaper latency and no port exhaustion.",
          task: {
            title: "Call an API without running out of ports",
            problem: "A Go service calls one internal API thousands of times under load. Every call must succeed without opening a new connection each time, and give up after 5 seconds.",
            result: "Calls share up to 50 idle connections to the host, and every response body is drained and closed.",
          },
        },
      },
      checks: [
        {
          id: 'fn-net-tcp-udp-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which does TCP guarantee that UDP does not?',
          options: [
            { text: 'In-order, reliable delivery of a byte stream', correct: true, why: "Sequence numbers, acks and retransmission give ordering and reliability. UDP datagrams can be lost, duplicated or reordered." },
            { text: 'Message boundaries', why: "Backwards: UDP preserves datagram boundaries; TCP is a byte stream and can split or merge your writes." },
            { text: 'Lower latency', why: "TCP adds a handshake and can stall on loss. UDP is usually lower latency." },
          ],
        },
        {
          id: 'fn-net-tcp-udp-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which workload is the best fit for UDP?',
          options: [
            { text: 'Live voice chat, where a late packet is useless', correct: true, why: "Retransmitting a 20 ms audio frame that arrives after its play time just adds delay. Apps skip or conceal the loss." },
            { text: 'Uploading a payroll file', why: "Every byte must arrive intact and in order. That is TCP's job." },
            { text: 'A REST API for order placement', why: "HTTP/1.1 and HTTP/2 run on TCP, and orders must not be silently dropped." },
          ],
        },
        {
          id: 'fn-net-tcp-udp-q3',
          kind: 'choice',
          level: 2,
          prompt: 'A Java client writes two 100-byte messages to a TCP socket. The server does one read() and gets 200 bytes. What happened?',
          options: [
            { text: 'Nothing wrong: TCP is a byte stream with no message boundaries, so the protocol must frame messages', correct: true, why: "Use a length prefix or delimiter, or a framed protocol like HTTP. Reads may also return partial messages." },
            { text: 'A packet was duplicated', why: "TCP removes duplicates. Both messages arrived once, merged into one read." },
            { text: 'The server has a buffer overflow', why: "The read buffer was big enough to receive both. This is normal stream behaviour." },
          ],
        },
        {
          id: 'fn-net-tcp-udp-q4',
          kind: 'choice',
          level: 3,
          prompt: "Under load, your service logs 'cannot assign requested address' when calling a downstream API. netstat shows tens of thousands of sockets in TIME_WAIT. Root cause and fix?",
          options: [
            { text: 'A new connection per request exhausts ephemeral ports; reuse pooled keep-alive connections', correct: true, why: "Each closed connection holds its port in TIME_WAIT for about a minute. Reusing connections removes the churn." },
            { text: 'The downstream is down; add retries', why: "The error is local: your machine has no free source ports. Retries make it worse." },
            { text: 'Disable TIME_WAIT on the server', why: "TIME_WAIT exists for correctness, and the ports being exhausted are on the client. Fix the churn instead." },
          ],
        },
      ],
      minutes: 14,
    },
    {
      id: 'fn-net-http',
      title: 'HTTP/1.1, HTTP/2, HTTP/3 and keep-alive',
      hook: "You will explain what each HTTP version fixed, why HTTP/2 still suffers on lossy networks, and what QUIC changes.",
      explain: {
        story: {
          body: [
            "HTTP/1.1 is a single checkout lane per connection: one customer at a time, so browsers open about six lanes per site. Keep-alive at least means you do not rebuild the lane for every customer.",
            "HTTP/2 lets many customers' items go through one lane interleaved, labelled by customer (streams). But if the conveyor belt itself jams (a lost TCP packet), everyone waits. HTTP/3 gives each customer their own belt section on a new road (QUIC over UDP), so one jam only delays that customer.",
          ],
          takeaway: "1.1: one request at a time per connection. 2: multiplexed streams on one TCP connection. 3: multiplexed streams on QUIC, no TCP head-of-line blocking.",
        },
        visual: {
          body: [
            "Draw three rows. HTTP/1.1: requests on a connection are sequential, so parallelism comes from multiple connections. HTTP/2: one connection, frames from streams 1, 3, 5 interleaved. HTTP/3: same interleaving, but on QUIC streams that are independent at the transport layer.",
          ],
          code: `HTTP/1.1  conn1: [req A][resp A][req B][resp B]
          conn2: [req C][resp C]            (~6 conns per origin)
HTTP/2    conn1: A1 C1 B1 A2 C2 B2 ...      (binary frames, 1 TCP conn)
          lost TCP segment -> ALL streams wait
HTTP/3    QUIC : A1 C1 B1 A2 C2 B2 ...      (over UDP)
          lost packet for A -> only stream A waits`,
          takeaway: "HTTP/2 fixed HTTP-level head-of-line blocking; HTTP/3 fixes the TCP-level one.",
        },
        math: {
          body: [
            "HTTP/1.1 (1997): persistent connections by default (keep-alive), text headers, one outstanding response per connection in practice (pipelining exists but is effectively unused). Connection: close ends it.",
            "HTTP/2 (2015): binary framing, multiplexed streams on one TCP connection, HPACK header compression, stream prioritisation. Browsers require TLS for it. Server push existed but browsers have removed support.",
            "HTTP/3 (RFC 9114, 2022): HTTP over QUIC, which runs on UDP and integrates TLS 1.3. Handshake is 1 RTT combined (0-RTT on resumption), streams are independent so loss affects only one stream, and connections survive IP changes (Wi-Fi to cellular) via connection IDs. Header compression is QPACK.",
          ],
          formula: "1.1: keep-alive, ~6 conns/origin, sequential per conn\n2  : 1 TCP conn, multiplexed streams, HPACK\n3  : QUIC/UDP, independent streams, TLS 1.3 built in, connection migration",
          takeaway: "Each version reduced connections and round trips while keeping HTTP semantics the same.",
        },
        example: {
          body: [
            "Your Java service calls a downstream API through a client that sends Connection: close. Every call pays a TCP and TLS handshake. Switching to a pooled keep-alive client removes those handshakes, so each call after the first costs only the request round trip plus server time.",
            "Between services, gRPC uses HTTP/2 so many concurrent RPCs share one connection. A gotcha: with L4 load balancing, one long-lived HTTP/2 connection pins all of a client's traffic to a single backend, so gRPC usually needs L7 or client-side load balancing.",
          ],
          code: `// Java 11+ HttpClient: one instance, pooled, HTTP/2 when the server supports it
HttpClient client = HttpClient.newBuilder()
    .version(HttpClient.Version.HTTP_2)
    .connectTimeout(Duration.ofSeconds(2))
    .build();

HttpRequest req = HttpRequest.newBuilder(URI.create(url)).GET().build();
HttpResponse<String> resp = client.send(req, HttpResponse.BodyHandlers.ofString());`,
          takeaway: "Reuse one client; let it pool and multiplex connections.",
          task: {
            title: "Call a downstream API efficiently",
            problem: "A Java service makes many calls to the same downstream API. Calls after the first should skip connection and TLS setup, and a connection attempt should fail after 2 seconds.",
            result: "One client is reused, speaks HTTP/2 when the server can, and resp holds the body as a String.",
          },
        },
      },
      checks: [
        {
          id: 'fn-net-http-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What is the main improvement of HTTP/2 over HTTP/1.1?',
          options: [
            { text: 'Multiplexing many concurrent requests over one connection', correct: true, why: "Binary framing lets streams interleave, so one connection replaces the six-connection workaround." },
            { text: 'It runs over UDP', why: "That is HTTP/3 (via QUIC). HTTP/2 runs over TCP." },
            { text: 'It introduced persistent connections', why: "Persistent connections (keep-alive) are the default since HTTP/1.1." },
          ],
        },
        {
          id: 'fn-net-http-q2',
          kind: 'choice',
          level: 2,
          prompt: 'On a lossy mobile network, an app switched from HTTP/1.1 to HTTP/2 and some pages got slower. Why can that happen?',
          options: [
            { text: 'With everything on one TCP connection, a single lost packet stalls every stream until it is retransmitted', correct: true, why: "TCP head-of-line blocking. Six HTTP/1.1 connections spread that risk. HTTP/3 fixes it with independent QUIC streams." },
            { text: 'HTTP/2 headers are larger', why: "HPACK makes headers smaller, not larger." },
            { text: 'HTTP/2 cannot use TLS', why: "Browsers only use HTTP/2 over TLS." },
          ],
        },
        {
          id: 'fn-net-http-q3',
          kind: 'multi',
          level: 2,
          prompt: 'Which are true of HTTP/3?',
          options: [
            { text: 'It runs over QUIC, which runs over UDP', correct: true, why: "QUIC implements reliability, ordering per stream and congestion control in user space on top of UDP." },
            { text: 'TLS 1.3 is built into the transport handshake', correct: true, why: "QUIC combines transport and crypto setup, so a new connection takes 1 RTT." },
            { text: 'A connection can survive the client changing IP address', correct: true, why: "QUIC identifies connections by connection ID, not the 4-tuple, so Wi-Fi to cellular can keep the connection." },
            { text: 'It changes HTTP methods and status codes', why: "Semantics (GET, POST, 200, 404, headers) are the same. Only the transport mapping changes." },
          ],
        },
        {
          id: 'fn-net-http-q4',
          kind: 'choice',
          level: 3,
          prompt: 'You deploy a gRPC service behind an L4 (TCP) load balancer with 5 backends. One backend is at 90% CPU, the others near idle. Most likely reason?',
          options: [
            { text: 'gRPC multiplexes over long-lived HTTP/2 connections, and an L4 balancer only balances connections, so a few clients pin all their requests to one backend', correct: true, why: "Balance per request instead: an L7 proxy (Envoy, a gRPC-aware LB) or client-side load balancing." },
            { text: 'gRPC requires sticky sessions', why: "gRPC does not require stickiness. The imbalance comes from connection-level balancing of long-lived connections." },
            { text: 'The busy backend has a slower CPU', why: "Possible in theory, but the symptom matches connection pinning, the well-known gRPC plus L4 issue." },
          ],
        },
      ],
      minutes: 14,
    },
    {
      id: 'fn-net-auth',
      title: 'CORS, cookies and JWTs',
      hook: "You will explain what CORS actually protects, when cookies beat tokens, and the security trade-offs of JWTs.",
      explain: {
        story: {
          body: [
            "The browser is a cautious assistant. A page from shop.com can send requests anywhere, but the assistant will not let that page read a response from bank.com unless bank.com explicitly says 'shop.com may read this'. That permission slip is CORS.",
            "A cookie is a wristband the browser shows automatically at every visit to the same site. That is convenient and also the risk: a malicious page can trigger a request and the wristband goes along (CSRF). A bearer token like a JWT is a pass your code must show on purpose, which avoids CSRF but means your JavaScript holds it, so XSS can steal it.",
          ],
          takeaway: "CORS controls what pages can read cross-origin. Cookies are sent automatically; tokens are sent deliberately.",
        },
        visual: {
          body: [
            "Draw the preflight: before a cross-origin PUT with a JSON body, the browser sends OPTIONS with Origin and Access-Control-Request-Method. Only if the response allows it does the real request go out.",
            "Draw a JWT as three base64url parts separated by dots: header (algorithm), payload (claims like sub, exp), signature. Anyone can decode the first two; only the signer can produce a valid third.",
          ],
          code: `browser (origin https://app.example)        api.example
  OPTIONS /orders
    Origin: https://app.example
    Access-Control-Request-Method: PUT  ---->
                                  <---- 204
    Access-Control-Allow-Origin: https://app.example
    Access-Control-Allow-Methods: PUT
  PUT /orders (Content-Type: application/json) --->

JWT:  xxxxx.yyyyy.zzzzz
      header . payload {sub, exp, roles} . HMAC/RSA signature`,
          takeaway: "Preflight asks permission; a JWT is signed, not encrypted.",
        },
        math: {
          body: [
            "Origin = scheme + host + port. Simple requests (GET/HEAD/POST with only simple headers and form-type content types) go straight out and CORS only gates reading the response. Anything else (PUT, DELETE, JSON content type, custom headers like Authorization) triggers an OPTIONS preflight. Access-Control-Allow-Origin: * cannot be combined with credentials; you must echo a specific allowed origin.",
            "Cookie attributes: HttpOnly (JavaScript cannot read it, limits XSS theft), Secure (HTTPS only), SameSite=Lax/Strict/None (whether it is sent on cross-site requests; Lax is the default in modern Chrome), plus Domain, Path, Max-Age.",
            "JWT: claims are readable by anyone, so never put secrets in them. Verify the signature with a pinned algorithm (reject alg none), check exp, iss and aud. They are stateless, so revocation is hard: use short-lived access tokens (minutes) plus refresh tokens that can be revoked server-side.",
          ],
          formula: "same origin ⇔ same scheme ∧ host ∧ port\nCORS = browser-enforced; curl and servers ignore it\nJWT = base64url(header).base64url(payload).signature",
          takeaway: "CORS is not an auth mechanism. It does not stop requests from scripts, curl or other servers.",
        },
        example: {
          body: [
            "An AngularJS front end on app.example calls a Spring Boot API on api.example. The browser blocks reads with 'No Access-Control-Allow-Origin header'. The fix is server-side config allowing that exact origin, not a browser plugin or allowing * with credentials.",
            "For a first-party web app, an HttpOnly, Secure, SameSite session cookie is usually the safer default. For mobile apps and service-to-service calls, bearer tokens (often JWTs) fit better because there is no browser cookie jar.",
          ],
          code: `@Configuration
class CorsConfig implements WebMvcConfigurer {
    @Override
    public void addCorsMappings(CorsRegistry reg) {
        reg.addMapping("/api/**")
           .allowedOrigins("https://app.example")
           .allowedMethods("GET", "POST", "PUT", "DELETE")
           .allowCredentials(true)
           .maxAge(3600); // cache the preflight
    }
}`,
          takeaway: "Allow specific origins on the server; CORS errors are fixed in API config, not the client.",
          task: {
            title: "Let one web origin call the API",
            problem: "A browser app at https://app.example must call a Spring Boot API on another origin, with cookies. Allow exactly that origin and those methods on /api/** and no other origin.",
            result: "app.example may read /api/** with cookies; other origins may not; a preflight is cached for 1 hour.",
          },
        },
      },
      checks: [
        {
          id: 'fn-net-auth-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What does CORS protect against?',
          options: [
            { text: 'A web page reading responses from another origin without that origin\'s permission', correct: true, why: "CORS relaxes the browser's same-origin policy in a controlled way. The server opts in per origin." },
            { text: 'Attackers calling your API with curl', why: "curl ignores CORS entirely. Server-side auth protects the API." },
            { text: 'Man-in-the-middle attacks', why: "That is TLS's job." },
          ],
        },
        {
          id: 'fn-net-auth-q2',
          kind: 'choice',
          level: 2,
          prompt: 'A front end sends fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" } }) to another origin. The server never sees the PUT. Why?',
          options: [
            { text: 'The browser sent an OPTIONS preflight first, and the server did not respond with matching Access-Control-Allow-* headers', correct: true, why: "PUT and a JSON content type both trigger a preflight. Configure the server to answer OPTIONS for that origin and method." },
            { text: 'Browsers do not allow PUT', why: "They do. Cross-origin PUT just requires a successful preflight." },
            { text: 'JSON bodies must be sent with GET', why: "GET requests normally have no body. Content type is not the blocker; the missing preflight response is." },
          ],
        },
        {
          id: 'fn-net-auth-q3',
          kind: 'choice',
          level: 2,
          prompt: "A teammate stores users' email and role in a JWT payload and says it is safe because the token is signed. What do you point out?",
          options: [
            { text: 'Signing prevents tampering, not reading: anyone holding the token can base64-decode the payload', correct: true, why: "A signature proves integrity and origin. Use encryption (JWE) or keep sensitive data server-side if confidentiality matters." },
            { text: 'Nothing; signed JWTs are encrypted', why: "A JWS (the usual JWT) is only signed. The payload is plain base64url." },
            { text: 'Roles cannot be stored in JWTs', why: "Roles in claims are common. The concern is confidentiality of personal data." },
          ],
        },
        {
          id: 'fn-net-auth-q4',
          kind: 'choice',
          level: 3,
          prompt: "The interviewer asks: 'An employee is fired. How do you make sure their JWT stops working immediately?'",
          options: [
            { text: 'Keep access tokens short-lived, revoke the refresh token server-side, and for immediate cut-off check a denylist (by token id or user) on each request', correct: true, why: "Stateless tokens cannot be recalled, so you bound their lifetime and add a small stateful check where instant revocation matters." },
            { text: 'Delete the token from the user\'s browser', why: "You cannot reach into their browser, and a copied token keeps working until exp." },
            { text: 'Rotate the signing key', why: "That invalidates every user's token at once, a heavy hammer for one person." },
          ],
        },
      ],
      minutes: 16,
    },
    {
      id: 'fn-net-lb',
      title: 'Load balancers and NAT',
      hook: "You will explain L4 vs L7 load balancing, common algorithms and health checks, and how NAT lets private servers reach the internet.",
      explain: {
        story: {
          body: [
            "A load balancer is the host at a busy restaurant: guests arrive at one door, and the host seats them at whichever table can take them, skipping tables that are closed. An L4 host only sees party size and door (IP and port); an L7 host reads the reservation (HTTP path, headers, cookies) and can send the birthday party to the room with the cake.",
            "NAT is a company switchboard: hundreds of extensions inside share one outside phone number. Outgoing calls are tracked so replies get routed back, but nobody outside can dial an internal extension directly.",
          ],
          takeaway: "LB: one address, many healthy backends. NAT: many private addresses behind one public address.",
        },
        visual: {
          body: [
            "Draw clients → LB → three app servers with a health-check arrow from the LB to each. Mark one red; the LB stops routing to it.",
            "Draw the NAT table: private 10.0.1.5:51000 ↔ public 34.1.2.3:40001 for a connection to an external API. The table entry is created by outbound traffic and expires when idle.",
          ],
          code: `             +---------- L7 LB (TLS termination, /api -> pool A) ----+
clients ---> |  health: GET /healthz every 10s                        |
             +---> app1 OK   +---> app2 OK   +---> app3 FAIL (skipped)

NAT gateway table
  inside 10.0.1.5:51000  <->  outside 34.1.2.3:40001  -> api.partner:443
  inside 10.0.1.6:51000  <->  outside 34.1.2.3:40002  -> api.partner:443`,
          takeaway: "Health checks decide where traffic goes; NAT maps private (IP, port) to public (IP, port).",
        },
        math: {
          body: [
            "L4 balancers route by IP and port and forward TCP or UDP connections; fast and protocol-agnostic. L7 balancers parse HTTP: route by host or path, terminate TLS, add headers, retry, rate-limit, and balance per request rather than per connection.",
            "Algorithms: round-robin; weighted round-robin; least connections (good when request times vary); consistent hashing (same key, same backend, useful for caches). Sticky sessions pin a user to a backend, which hurts even load and failover; prefer stateless services with shared session storage.",
            "Private ranges (RFC 1918): 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16. Port address translation rewrites source IP and port on the way out and reverses it for replies. Each public IP has about 64k ports per destination, so huge fan-out to one partner through one NAT IP can exhaust them.",
          ],
          formula: "L4: route by (IP, port), balance connections\nL7: route by HTTP (host, path, headers), balance requests\nNAT: (privIP, privPort) <-> (pubIP, pubPort), created outbound",
          takeaway: "Pick L7 when you need HTTP awareness; keep services stateless so any backend can serve any request.",
        },
        example: {
          body: [
            "A Gin service behind a load balancer restarts during a deploy and drops in-flight requests. The fix is graceful shutdown: fail the readiness check first so the LB stops sending new traffic, then let http.Server.Shutdown drain existing requests before exiting.",
            "A partner whitelists your outbound IP, but calls from your Kubernetes pods fail. The pods' traffic leaves through a cloud NAT gateway, so the partner sees the NAT's public IP, not the node or pod IPs. Give them the NAT IPs.",
          ],
          code: `srv := &http.Server{Addr: ":8080", Handler: router}
go srv.ListenAndServe()

<-ctx.Done()                     // SIGTERM received
ready.Store(false)               // /readyz now returns 503
time.Sleep(10 * time.Second)     // let the LB notice
shutdownCtx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
defer cancel()
srv.Shutdown(shutdownCtx)        // stop accepting, drain in-flight`,
          takeaway: "Deploys without errors need health checks and graceful draining working together.",
          task: {
            title: "Deploy without dropping requests",
            problem: "When the service gets SIGTERM during a deploy, the load balancer must stop sending it new requests, and every request already in progress must finish before the process exits.",
            result: "/readyz returns 503 for 10 s, then requests in flight get up to 20 s to finish.",
          },
        },
      },
      checks: [
        {
          id: 'fn-net-lb-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What can an L7 load balancer do that an L4 one cannot?',
          options: [
            { text: 'Route requests by URL path or header', correct: true, why: "L7 parses HTTP, so it can send /api to one pool and /static to another." },
            { text: 'Distribute TCP connections across backends', why: "That is exactly what L4 balancers do." },
            { text: 'Run health checks', why: "Both kinds run health checks." },
          ],
        },
        {
          id: 'fn-net-lb-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Some requests take 10 ms and some take 5 s, mixed randomly. Which balancing algorithm keeps backends most evenly loaded?',
          options: [
            { text: 'Least connections', correct: true, why: "It sends new work to the backend with the fewest in-flight requests, adapting to uneven request durations." },
            { text: 'Round-robin', why: "Round-robin ignores how busy a backend is, so one unlucky server can pile up slow requests." },
            { text: 'Sticky sessions', why: "Stickiness pins users regardless of load, making imbalance worse." },
          ],
        },
        {
          id: 'fn-net-lb-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Why can an internet client not open a connection directly to a server at 10.0.1.5 behind a NAT gateway?',
          options: [
            { text: '10.0.1.5 is a private address not routable on the internet, and NAT only creates mappings for connections initiated from inside', correct: true, why: "Inbound access needs a load balancer, port forwarding or a public IP." },
            { text: 'NAT encrypts all traffic', why: "NAT rewrites addresses; it does not encrypt." },
            { text: 'Firewalls block port 10', why: "10.0.1.5 is an IP address, not a port." },
          ],
        },
        {
          id: 'fn-net-lb-q4',
          kind: 'choice',
          level: 3,
          prompt: 'After enabling sticky sessions to fix a login bug, one backend crashes and all its users are logged out. What design fixes the root problem?',
          options: [
            { text: 'Make the service stateless: store sessions in a shared store (Redis or the database) or use tokens, then drop stickiness', correct: true, why: "The login bug came from in-memory session state. Externalise it and any backend can serve any user." },
            { text: 'Add more sticky backends', why: "Each user is still tied to one machine's memory, and that machine can still crash." },
            { text: 'Use round-robin with sticky sessions', why: "Stickiness overrides the algorithm for existing users, so this changes nothing." },
          ],
        },
      ],
      minutes: 14,
    },
  ],
  boss: [
    {
      id: 'fn-net-q1',
      kind: 'choice',
      level: 3,
      prompt: 'Users on another continent (RTT 150 ms) complain a dashboard takes over 5 s to load. It makes 12 sequential API calls, each on a new HTTPS connection. Which change helps most?',
      options: [
        { text: 'Reuse one keep-alive (ideally HTTP/2) connection and batch or parallelise the calls', correct: true, why: "Each new connection costs about 2 RTT of handshakes plus 1 RTT per request: roughly 12 × 450 ms. Reuse removes the handshakes; batching removes most of the request RTTs." },
        { text: 'Increase server CPU', why: "The time is spent in network round trips, not server work." },
        { text: 'Lower the DNS TTL', why: "A lower TTL increases lookups. It does nothing for repeated handshakes." },
      ],
    },
    {
      id: 'fn-net-q2',
      kind: 'multi',
      level: 3,
      prompt: 'Which statements are correct?',
      options: [
        { text: 'CORS is enforced by browsers, not by servers or HTTP clients like curl', correct: true, why: "The server only sends headers; the browser decides whether a page can read the response." },
        { text: 'HTTP/2 removes TCP-level head-of-line blocking', why: "It removes HTTP-level blocking but still runs on one TCP connection. HTTP/3 removes the TCP-level problem." },
        { text: 'A JWT payload can be read by anyone who has the token', correct: true, why: "It is base64url-encoded, not encrypted." },
        { text: 'TCP preserves the boundaries of each write() as separate messages', why: "TCP is a byte stream. Framing is the application's job." },
      ],
    },
    {
      id: 'fn-net-q3',
      kind: 'choice',
      level: 2,
      prompt: 'Which cookie attribute stops JavaScript on the page from reading a session cookie?',
      options: [
        { text: 'HttpOnly', correct: true, why: "HttpOnly hides the cookie from document.cookie, limiting theft via XSS." },
        { text: 'Secure', why: "Secure only restricts the cookie to HTTPS." },
        { text: 'SameSite=Strict', why: "SameSite controls cross-site sending (CSRF), not script access." },
      ],
    },
    {
      id: 'fn-net-q4',
      kind: 'choice',
      level: 3,
      prompt: 'During every deploy, about 0.5% of requests fail with 502 from the load balancer. What is the most likely gap?',
      options: [
        { text: 'Instances stop before the LB removes them: no readiness failure and drain period before shutdown', correct: true, why: "The LB keeps routing to an instance that is exiting. Fail readiness, wait for the LB to notice, then gracefully drain." },
        { text: 'DNS TTL is too long', why: "Instances behind one LB do not change its DNS record." },
        { text: 'TLS certificates rotate on deploy', why: "Certificate problems would fail every request, not a small fraction during rollout." },
      ],
    },
  ],
};
