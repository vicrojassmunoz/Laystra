def csv_safe(value: str) -> str:
    """Evita que Excel interprete como fórmula un texto escrito por el usuario."""
    return f"'{value}" if value.startswith(("=", "+", "-", "@", "\t", "\r")) else value
