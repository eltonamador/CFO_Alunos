"use client";
import { useId, useState } from "react";
import { formatOfficerPhone, type OfficerContact } from "../domain/officerContact";

export function OfficerContactFields({
  contacts = [],
  recipientName = "",
  recipientContact = "",
}: {
  contacts?: OfficerContact[];
  recipientName?: string;
  recipientContact?: string;
}) {
  const [name, setName] = useState(recipientName);
  const [phone, setPhone] = useState(recipientContact);
  const id = useId();
  const selected = contacts.find(
    (contact) => contact.officer_name === name && contact.phone === phone,
  );
  const field = "h-11 w-full rounded-md border bg-background px-3";
  return (
    <>
      <div className="space-y-2 rounded-md border border-primary/20 bg-primary/5 p-3 sm:col-span-2">
        <label htmlFor={id} className="block text-sm font-semibold">
          Escolher oficial e telefone
        </label>
        <select
          id={id}
          value={selected ? contacts.indexOf(selected).toString() : ""}
          className={field}
          onChange={(event) => {
            const contact = contacts[Number(event.target.value)];
            if (event.target.value && contact) {
              setName(contact.officer_name);
              setPhone(contact.phone);
            } else {
              setName("");
              setPhone("");
            }
          }}
        >
          <option value="">Informar outro oficial</option>
          {contacts.map((contact, index) => (
            <option key={`${contact.officer_name}-${contact.phone}`} value={index}>
              {contact.officer_name} · {formatOfficerPhone(contact.phone)} ·{" "}
              {contact.source === "roster"
                ? "previsto no GBM · escala DOP"
                : contact.source === "roster-superior"
                  ? "Superior de Dia · escala DOP"
                  : contact.source === "roster-praia"
                    ? "oficial de praia · escala"
                    : "contato confirmado"}
            </option>
          ))}
        </select>
        <p className="text-xs text-muted-foreground">
          {contacts.length
            ? "A escala indica quem estava previsto, mas pode mudar. Confirme com quem acompanhou seu plantão e confira o telefone antes de enviar."
            : "Os oficiais aparecem aqui após a Coordenação confirmar o contato na avaliação. Informe o nome e o número abaixo."}
        </p>
      </div>
      <label className="space-y-1 text-sm">
        <span>Oficial responsável pelo serviço — posto e nome</span>
        <input
          required
          name="recipientName"
          minLength={3}
          maxLength={120}
          value={name}
          onChange={(event) => setName(event.target.value)}
          className={field}
        />
      </label>
      <label className="space-y-1 text-sm">
        <span>Contato de destino (WhatsApp ou telefone)</span>
        <input
          required
          name="recipientContact"
          minLength={3}
          maxLength={200}
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          placeholder="Telefone ou e-mail conferido"
          className={field}
        />
      </label>
    </>
  );
}
