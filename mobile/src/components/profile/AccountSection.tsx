import { signOut, useAccount } from "../../account/account";
import { useOfflineStatus } from "../../offline/status";
import { useSession } from "../../session/SessionContext";
import { showAlert } from "../../utils/alert";
import { Section } from "../ui/Card";
import Row from "../ui/Row";

export default function AccountSection() {
  const { user } = useAccount();
  const { active } = useSession();
  const { pending, changes } = useOfflineStatus();

  function confirm() {
    if (active) {
      showAlert("Tienes un entreno abierto", "Guárdalo o termínalo antes de cerrar sesión.");
      return;
    }
    showAlert(
      "¿Cerrar sesión?",
      pending.length + changes > 0
        ? "Lo que falta por subir se queda en este móvil y se subirá cuando vuelvas a entrar."
        : "Tus datos siguen guardados en el servidor.",
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Cerrar sesión", style: "destructive", onPress: signOut },
      ]
    );
  }

  return (
    <Section rule={false} title="Cuenta">
      <Row title="Usuario" value={user?.username} />
      <Row title="Cerrar sesión" titleTone="danger" onPress={confirm} />
    </Section>
  );
}
