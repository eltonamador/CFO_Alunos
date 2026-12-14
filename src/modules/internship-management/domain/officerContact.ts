export type OfficerContact = {
  officer_name: string;
  phone: string;
  source?: "roster" | "roster-superior" | "roster-praia";
};

export function formatOfficerPhone(phone: string) {
  const match = /^(55)(\d{2})(\d{4,5})(\d{4})$/.exec(phone);
  return match ? `+${match[1]} (${match[2]}) ${match[3]}-${match[4]}` : phone;
}

export function evaluationVehiclePrefix(details: unknown): string | undefined {
  if (!details || typeof details !== "object" || !("vehiclePrefix" in details)) return;
  return typeof details.vehiclePrefix === "string"
    ? details.vehiclePrefix.trim() || undefined
    : undefined;
}
