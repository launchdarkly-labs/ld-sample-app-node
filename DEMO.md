## What this shows

ToggleWear wants to give its early access drop to every shopper. A guarded
rollout releases it a few shoppers at a time and watches how often they add
something to the cart. When the drop makes that number fall, LaunchDarkly
finds it and rolls the release back by itself.

The store is small on purpose: one page, three flags, five shoppers. The
"Under the hood" panel on the page shows the context, each flag value and
the reason for it, so you can also use it to explain targeting.

## LaunchDarkly features

- Guarded rollouts: release to a few shoppers, watch a metric, roll back
  on a regression.
- Metrics: a custom conversion metric from an `add-to-cart` event.
- Targeting: segments, rules and evaluation reasons.
- Flags in two places: `memberPricing` in Node.js, the other two in the
  browser, with live updates.

## The story (about 10 minutes)

1. **Open the app.** You are a guest. Scroll to "Under the hood": every
   flag shows its value and `FALLTHROUGH` as the reason.
2. **Switch "Shop as" to Megan Caldwell.** She is a beta tester. The
   early access drop appears, and the reason is `RULE_MATCH`. Alex and
   Diane are members: they get member prices instead.
3. **Say what the business wants.** The drop did well with beta testers.
   Now everyone gets it, but carefully.
4. **Start the guarded rollout.** In LaunchDarkly, open the
   `earlyAccessDrop` flag in the Test environment. On the **Default rule**,
   click **Edit**. From the **Serve** menu, select **Guarded rollout** and
   roll out `true`. Under **Metrics to monitor**, select **Add to cart**
   and check **Auto rollback**. Choose a short custom duration, then
   **Review and save**.
5. **Show the healthy rollout.** The **Monitoring** tab of the flag shows
   both groups. Shoppers with the drop add to the cart a little more often
   (33% and 30%). Switch back to Guest in the store and reload the shopper
   a few times: a guest may or may not have the drop yet.
6. **Break it.** Open the `trafficMode` flag and change the default rule
   to **Regression**. Shoppers with the drop now add to the cart much less
   often (12% and 30%).
7. **The aha moment.** LaunchDarkly finds the regression, rolls the
   default rule of `earlyAccessDrop` back to `false`, and sends a
   notification. Nobody had to watch a dashboard.
8. **Reset.** Set `trafficMode` back to **Healthy**. You can start a new
   guarded rollout on the flag to run the story again.

## Traffic

A `traffic` container runs next to the store. It plays the part of 5,000
shoppers, at 10 visits a second. For each one it evaluates
`earlyAccessDrop` and sometimes sends `add-to-cart`, as the store does.
It starts with the instance. Control it with the `trafficMode` flag:

| Variation | What the traffic does |
| --- | --- |
| Healthy (start) | Shoppers with the drop buy a little more often |
| Regression | Shoppers with the drop buy much less often |
| Off | No traffic |

The container checks the flag every five seconds.

## What is seeded, and why

| Resource | Starting state | Why |
| --- | --- | --- |
| `announcementOffer` | On. Members get `member-message`, everyone else `free-shipping` | The store's README describes this rule |
| `earlyAccessDrop` | On. Beta testers and developers get `true`, the default rule serves `false` | The story starts with the drop limited to two segments; the guarded rollout changes the default rule |
| `memberPricing` | On. Members get `true`, everyone else `false` | The store's README describes this rule |
| `trafficMode` | On, serving `healthy` | The traffic starts healthy, so a rollout has a baseline |
| Segments | One shopper each: `chris-donovan`, `megan-caldwell`, `alex-rivera`, `diane-whitaker` | See the limitation below |
| Metric `add-to-cart` | Conversion metric, higher is better, analyzed by `user` | The metric the guarded rollout watches |

## Created during the demo

| Key or pattern | Created by | When |
| --- | --- | --- |
| The guarded rollout on `earlyAccessDrop` | The presenter, in the LaunchDarkly UI | Step 4 |

## Launch parameters

None.

## Setup the SE does

None. Start the guarded rollout during the call (step 4). For a call with
little time, start it a few minutes before, so that the Monitoring tab
already has data.

## Known limitations

- The segments list the four shoppers by key. In the sample's own setup
  they are rule-based segments on the `role` and `tier` attributes. The
  depot cannot seed rule-based segments yet. The store behaves the same.
- How fast the rollback comes depends on the rollout duration you choose.
  Choose a short one.
- The page loads the LaunchDarkly JavaScript SDK and a font from the
  internet.
