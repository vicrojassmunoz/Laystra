import { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, View } from "react-native";

import { makeStyles, space } from "../../theme/theme";
import SheetHeader from "../SheetHeader";
import Button from "./Button";

type Props = {
  visible: boolean;
  title: string;
  onClose: () => void;
  // Botón atrás / gesto del sistema, si no debe cerrar la hoja (p. ej. volver al
  // paso anterior). Por defecto, onClose.
  onRequestClose?: () => void;
  children: ReactNode;
};

// Hoja inferior con cabecera y botón "Cerrar". Tocar fuera cierra.
export default function Sheet({ visible, title, onClose, onRequestClose, children }: Props) {
  const styles = useStyles();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onRequestClose ?? onClose}
    >
      <Pressable accessible={false} style={styles.backdrop} onPress={onClose}>
        {/* El Modal se renderiza fuera del navigator, así que no hay nada por
            encima de la tarjeta que compensar: sin keyboardVerticalOffset. */}
        <KeyboardAvoidingView
          style={styles.avoider}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          {/* onPress vacío: el toque lo capta el Pressable más interno, así que
              tocar dentro de la tarjeta no llega al fondo. */}
          <Pressable accessible={false} style={styles.card} onPress={() => {}}>
            <SheetHeader title={title} onClose={onClose} />
            {children}
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

type ActionsProps = {
  onCancel: () => void;
  // Solo en selección múltiple: "Listo (n)", desactivado por debajo del mínimo.
  done?: { count: number; min: number; onPress: () => void };
};

export function SheetActions({ onCancel, done }: ActionsProps) {
  const styles = useStyles();
  return (
    <View style={styles.actions}>
      <Button title="Cancelar" variant="tinted" size="large" style={styles.action} fullWidth onPress={onCancel} />
      {done ? (
        <Button
          title={`Listo (${done.count})`}
          variant="filled"
          size="large"
          style={styles.action}
          fullWidth
          disabled={done.count < done.min}
          onPress={done.onPress}
        />
      ) : null}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  // El tope de altura va aquí y no en la tarjeta: un maxHeight en % solo se
  // resuelve si el padre tiene altura definida (el fondo, con flex: 1).
  // 92%: con el teclado abierto se resta su altura, y con menos no quedaba
  // sitio para los resultados del buscador.
  avoider: { maxHeight: "92%" },
  card: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: space.xl,
    flexShrink: 1,
  },
  actions: { flexDirection: "row", gap: space.md, marginTop: space.md },
  action: { flex: 1 },
}));
