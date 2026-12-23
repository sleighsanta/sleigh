/* Shared honest wording. One place, so the home page, /method, /api/proof, llms.txt and the README say the same thing. */

export const NOT_A_RAFFLE =
  "A SLEIGH exchange is a gift swap, not a raffle or a game of chance: every member puts in the same amount of the same asset and every member who reveals receives exactly one gift of that same amount. Nobody wins or loses value; only who gives to whom is drawn.";

export const LAST_REVEALER =
  "The one limit of commit–reveal: the last member who can still reveal may see the other secrets and choose not to reveal. That changes the draw. It costs them their own gift (their deposit is returned to them instead), and they still cannot pick a particular receiver for anyone; they can only choose between two outcomes, revealing or not.";

export const FAQ: { q: string; a: string }[] = [
  { q: "Is this a raffle?", a: NOT_A_RAFFLE },
  {
    q: "What does SLEIGH charge?",
    a: "Nothing beyond gas on Robinhood Chain. The contracts have no fee, no owner and no admin. The $SLEIGH token is not needed for anything that runs today.",
  },
  {
    q: "Can the organiser pick who I get, or run off with the deposits?",
    a: "No. After creating an exchange the organiser has no power left: they cannot remove members, change the dates, close early or touch deposits. The pairs come from secrets every revealed member committed to before anyone could see the others.",
  },
  {
    q: "What if I forget to reveal?",
    a: "You are left out of the draw and your own deposit is returned to you at delivery. The others still swap among themselves. If fewer than two members reveal, everyone gets their deposit back.",
  },
  {
    q: "Who presses Deliver?",
    a: "Anyone, once the delivery time has passed: a member, the organiser or a stranger. The transaction can only send each deposit to the next member in the drawn loop, or back to its owner.",
  },
  {
    q: "Does it have to be Christmas?",
    a: "No. New exchanges default to 25 December 2026, 00:00 UTC, but any date up to 400 days ahead works: birthdays, team events, the new year.",
  },
  {
    q: "Which tokens can be gifts?",
    a: "USDG and official stock tokens on Robinhood Chain. The contracts check this on chain for every gift: USDG by address, stock tokens by the issuer's proxy code and a supply above zero. Look-alike tokens with the same name are refused.",
  },
  {
    q: "What happens to a claim link nobody claims?",
    a: "After the expiry you chose (1 hour to 90 days), anyone can return it, and it can only go back to you. Before that, whoever opens the link first chooses the receiving address.",
  },
];

export const LIMITS: string[] = [
  LAST_REVEALER,
  "Members reveal in a window between joining closing and delivery. Your secret comes from a wallet signature and a copy is kept in your browser; if both the wallet and the browser are lost, you cannot reveal and your deposit comes back to you.",
  "Direct sends are all or nothing: if one receiver is blocked by the token issuer, the whole send reverts and nothing moves. In exchanges, a gift the token refuses to deliver waits in the contract for its receiver (claimHeld).",
  "Claim links are bearer links: anyone holding the link before it is claimed can claim it. Send each link privately.",
  "SLEIGH sets no prices and shows no prices. A stock-token gift keeps the market value it has, which moves.",
];
