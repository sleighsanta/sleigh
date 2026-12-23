import { stars } from "@/components/scene/geometry";

/*
 * The snowy valley every page stands in: the project's illustration (public/scene/valley*.webp, portrait file on tall screens)
 * with a few twinkling stars in the empty part of the sky. The picture is laid out in globals.css (.sl-art): its left and right
 * parts keep their proportions and only the plain sky and snow in the middle stretch.
 */
export function NightScene() {
  const sky = stars(34, { x: 330, y: 40, w: 780, h: 380 }, 11);
  return (
    <>
      <div className="sl-art sl-art-valley" />
      <svg className="sl-art-stars" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">
        {sky.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} fill={s.warm ? "#F5C7A2" : "#FDFCFA"} className="sc-star" style={{ ["--d" as string]: `${s.d}s` }} />
        ))}
      </svg>
    </>
  );
}
