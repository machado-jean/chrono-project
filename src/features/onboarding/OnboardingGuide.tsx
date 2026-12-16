import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";

import { ModalDialog } from "../../components/ModalDialog";
import { useLanguage, type TranslationKey } from "../../i18n/language";
import { GUIDE_CARD_WIDTH as CARD_WIDTH, GUIDE_STEPS, placeGuideCard, type GuideBox as Box } from "./guide";

const SPOTLIGHT_PADDING = 4;

const STEP_TEXT: Readonly<Record<string, readonly [TranslationKey, TranslationKey]>> = {
  welcome: ["guide.welcomeTitle", "guide.welcomeText"],
  projects: ["guide.projectsTitle", "guide.projectsText"],
  newTask: ["guide.newTaskTitle", "guide.newTaskText"],
  table: ["guide.tableTitle", "guide.tableText"],
  views: ["guide.viewsTitle", "guide.viewsText"],
  filters: ["guide.filtersTitle", "guide.filtersText"],
  menus: ["guide.menusTitle", "guide.menusText"],
};

function measureTarget(selector: string | null): Box | null {
  if (selector === null) return null;
  const element = document.querySelector<HTMLElement>(selector);
  if (element === null) return null;
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;
  return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
}

interface OnboardingGuideProps {
  readonly onClose: () => void;
}

export function OnboardingGuide({ onClose }: OnboardingGuideProps) {
  const { t } = useLanguage();
  const [stepIndex, setStepIndex] = useState(0);
  const [target, setTarget] = useState<Box | null>(null);
  const [cardPosition, setCardPosition] = useState<{ top: number; left: number } | null>(null);
  const cardContentRef = useRef<HTMLDivElement>(null);
  const step = GUIDE_STEPS[stepIndex] ?? GUIDE_STEPS[0];
  const last = stepIndex === GUIDE_STEPS.length - 1;
  const [titleKey, textKey] = STEP_TEXT[step?.id ?? "welcome"] ?? STEP_TEXT.welcome ?? ["guide.welcomeTitle", "guide.welcomeText"];

  const layout = useCallback(() => {
    const selector = step?.target ?? null;
    const box = measureTarget(selector);
    setTarget(box);
    const cardHeight = cardContentRef.current?.parentElement?.getBoundingClientRect().height ?? 220;
    setCardPosition(placeGuideCard(box, cardHeight, window.innerWidth, window.innerHeight));
  }, [step]);

  useLayoutEffect(() => {
    const selector = step?.target ?? null;
    const element = selector === null ? null : document.querySelector<HTMLElement>(selector);
    if (element !== null && "scrollIntoView" in element) element.scrollIntoView({ block: "nearest", inline: "nearest" });
    const frame = window.requestAnimationFrame(layout);
    return () => { window.cancelAnimationFrame(frame); };
  }, [layout, step]);

  useEffect(() => {
    window.addEventListener("resize", layout);
    window.addEventListener("scroll", layout, true);
    return () => {
      window.removeEventListener("resize", layout);
      window.removeEventListener("scroll", layout, true);
    };
  }, [layout]);

  useEffect(() => {
    cardContentRef.current?.querySelector<HTMLElement>("[data-guide-primary]")?.focus();
  }, [stepIndex]);

  const cardStyle: CSSProperties = cardPosition === null
    ? { width: CARD_WIDTH, visibility: "hidden" }
    : { width: CARD_WIDTH, top: cardPosition.top, left: cardPosition.left };

  return (
    <>
      {target === null ? null : (
        <div
          className="onboarding-spotlight"
          aria-hidden="true"
          style={{
            top: target.top - SPOTLIGHT_PADDING,
            left: target.left - SPOTLIGHT_PADDING,
            width: target.width + SPOTLIGHT_PADDING * 2,
            height: target.height + SPOTLIGHT_PADDING * 2,
          }}
        />
      )}
      <ModalDialog
        className="onboarding-card"
        backdropClassName={target === null ? "onboarding-backdrop dimmed" : "onboarding-backdrop"}
        labelledBy="onboarding-title"
        describedBy="onboarding-text"
        style={cardStyle}
        onClose={onClose}
      >
        <div ref={cardContentRef}>
          <p className="onboarding-progress">
            {t("guide.label")} · {t("guide.stepOf").replace("{step}", String(stepIndex + 1)).replace("{total}", String(GUIDE_STEPS.length))}
          </p>
          <h2 id="onboarding-title">{t(titleKey)}</h2>
          <p id="onboarding-text">{t(textKey)}</p>
          <div className="onboarding-dots" aria-hidden="true">
            {GUIDE_STEPS.map((candidate, index) => <span key={candidate.id} className={index === stepIndex ? "active" : ""} />)}
          </div>
          <div className="onboarding-actions">
            {last ? <span /> : <button type="button" className="text-button" onClick={onClose}>{t("guide.skip")}</button>}
            <div>
              {stepIndex === 0 ? null : (
                <button type="button" className="secondary-button" onClick={() => { setStepIndex((index) => index - 1); }}>{t("guide.back")}</button>
              )}
              <button
                type="button"
                className="primary-button"
                data-guide-primary
                data-dialog-initial-focus
                onClick={() => { if (last) onClose(); else setStepIndex((index) => index + 1); }}
              >
                {last ? t("guide.finish") : t("guide.next")}
              </button>
            </div>
          </div>
        </div>
      </ModalDialog>
    </>
  );
}
