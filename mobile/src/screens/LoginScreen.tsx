import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { View } from "react-native";

import { signIn, signUp } from "../account/account";
import { Letter } from "../components/Figures";
import Button from "../components/ui/Button";
import Screen from "../components/ui/Screen";
import TextField from "../components/ui/TextField";
import Txt from "../components/ui/Txt";
import { makeStyles, space } from "../theme/theme";

const useStyles = makeStyles(() => ({
  content: { paddingTop: space.xxxl * 2 },
  head: { gap: space.lg },
  form: { gap: space.md },
}));

function problem(creating: boolean, code: string, username: string, password: string): string | null {
  if (creating && code.trim() === "") return "Falta el código de invitación.";
  if (!/^[a-z0-9._-]{3,30}$/i.test(username.trim())) {
    return "El usuario lleva de 3 a 30 letras sin acentos, números, puntos o guiones.";
  }
  if (password.length < 8) return "La contraseña tiene 8 caracteres o más.";
  return null;
}

// Lo único que se ve sin haber entrado. Es un formulario: sin figuras, solo la letra.
export default function LoginScreen() {
  const styles = useStyles();
  const [creating, setCreating] = useState(false);
  const [code, setCode] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (busy) return;
    const invalid = problem(creating, code, username, password);
    setError(invalid);
    if (invalid) return;
    setBusy(true);
    try {
      // Al entrar, App.tsx cambia esta pantalla por Home.
      await (creating ? signUp(code, username, password) : signIn(username, password));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo entrar.");
      setBusy(false);
    }
  }

  return (
    <Screen contentStyle={styles.content}>
      <StatusBar style="auto" />
      <View style={styles.head}>
        <Letter size={72} />
        <Txt variant="largeTitle">{creating ? "Crear cuenta" : "Entrar"}</Txt>
      </View>

      <View style={styles.form}>
        {creating ? (
          <TextField
            value={code}
            onChangeText={setCode}
            placeholder="Código de invitación"
            accessibilityLabel="Código de invitación"
            autoCapitalize="characters"
            autoCorrect={false}
          />
        ) : null}
        <TextField
          value={username}
          onChangeText={setUsername}
          placeholder="Usuario"
          accessibilityLabel="Usuario"
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="username"
          autoComplete="username"
        />
        <TextField
          value={password}
          onChangeText={setPassword}
          placeholder="Contraseña"
          accessibilityLabel="Contraseña"
          secureTextEntry
          autoCapitalize="none"
          textContentType={creating ? "newPassword" : "password"}
          autoComplete={creating ? "new-password" : "current-password"}
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
        />
        {error ? (
          <Txt variant="subhead" tone="danger" accessibilityLiveRegion="polite">
            {error}
          </Txt>
        ) : null}
      </View>

      <View style={styles.form}>
        <Button
          title={busy ? "Un momento…" : creating ? "Crear cuenta" : "Entrar"}
          variant="filled"
          size="large"
          fullWidth
          disabled={busy}
          onPress={() => void submit()}
        />
        <Button
          title={creating ? "Ya tengo cuenta" : "Tengo una invitación"}
          variant="plain"
          fullWidth
          disabled={busy}
          onPress={() => {
            setCreating(!creating);
            setError(null);
          }}
        />
      </View>
    </Screen>
  );
}
