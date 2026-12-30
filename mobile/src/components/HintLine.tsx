import { TOUCH, makeStyles, space } from "../theme/theme";
import { formatSetLine } from "../utils/format";
import { Suggestion } from "../utils/suggest";
import PressableScale from "./ui/PressableScale";
import Txt from "./ui/Txt";

const useStyles = makeStyles(() => ({
  line: { minHeight: 32, justifyContent: "center", marginLeft: TOUCH + space.sm },
}));

// Peso y reps sugeridos para la serie que toca, y por qué. Con onUse (el campo lleva
// otro peso), tocarla pone el sugerido.
export default function HintLine({ hint, equipment, onUse }: { hint: Suggestion; equipment?: string | null; onUse?: () => void }) {
  const styles = useStyles();
  const line = formatSetLine(hint.weight, hint.unit, hint.reps, equipment, hint.extra);
  return (
    <PressableScale
      onPress={onUse}
      disabled={!onUse}
      accessibilityRole={onUse ? "button" : "text"}
      accessibilityLabel={`Sugerencia: ${line}.${hint.why ? ` ${hint.why}` : ""}${onUse ? " Usar este peso" : ""}`}
      hitSlop={{ top: 6, bottom: 6 }}
      boxStyle={styles.line}
    >
      <Txt variant="footnote" tone="secondary" numeric>
        <Txt variant="footnote" weight="700" tone={onUse ? "tint" : "label"} numeric>
          {line}
        </Txt>
        {hint.why ? `. ${hint.why}` : null}
      </Txt>
    </PressableScale>
  );
}
