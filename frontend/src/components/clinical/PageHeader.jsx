import { ArrowLeft } from "lucide-react";

import boardPicture from "../../assets/board/board-banner.webp";

/**
 * The top of every page: a banner in the section's colour with an optional way back, the title, a
 * line under it and the page's actions. `large` is the dashboard's welcome.
 */
export function PageHeader({ title, meta, metaFirst = false, actions, back, large = false }) {
  const line = meta ? <div className="text-[15px] font-medium first-letter:uppercase">{meta}</div> : null;
  const buttons = actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null;
  return (
    <div className="on-banner relative mb-4 overflow-hidden rounded-3xl bg-action text-on-action lg:mb-6">
      <img
        src={boardPicture}
        alt=""
        className={`pointer-events-none absolute top-1/2 h-auto max-w-none -translate-y-1/2 ${large ? "right-[-10rem] w-60 sm:right-[-3%] sm:w-[22rem]" : "right-[-8.25rem] w-48 sm:right-[-2%] sm:w-64 lg:w-80"} ${back ? "hidden sm:block" : ""}`}
      />
      <div className={`relative flex flex-col justify-center gap-5 px-5 py-5 sm:px-8 lg:px-10 ${large ? "min-h-[13rem] lg:min-h-[15rem]" : "min-h-[7rem] lg:min-h-[9.5rem]"} ${large ? "sm:pr-[20rem] lg:pr-[22rem]" : "sm:pr-[16rem] lg:pr-[24rem]"}`}>
        {back ? (
          <div className="flex items-center justify-between gap-2 sm:justify-start">
            <button type="button" onClick={back.onClick} className="inline-flex h-11 items-center gap-1.5 rounded-full bg-surface px-4 text-sm font-semibold text-ink hover:bg-surface-muted sm:h-10">
              <ArrowLeft size={16} aria-hidden /> {back.label}
            </button>
            {buttons}
          </div>
        ) : null}
        <div className={`flex min-w-0 flex-col gap-2 ${back ? "" : "pr-16 sm:pr-0"}`}>
          {metaFirst ? line : null}
          <h1 className={`text-balance font-semibold leading-[1.1] tracking-tight ${large ? "text-[30px] lg:text-[40px]" : "text-[26px] lg:text-[34px]"}`}>{title}</h1>
          {metaFirst ? null : line}
        </div>
        {back ? null : buttons}
      </div>
    </div>
  );
}
