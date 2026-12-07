#!/usr/bin/env python3
"""Calcula uma prévia local a partir da extração somente de leitura; sem rede."""

import argparse
import hashlib
import json
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo


def instant(value):
    pattern = "%Y-%m-%dT%H:%M:%S.%f%z" if "." in value else "%Y-%m-%dT%H:%M:%S%z"
    return datetime.strptime(value, pattern)


def microseconds(delta):
    return (delta.days * 86400 + delta.seconds) * 1000000 + delta.microseconds


def interval(start, end):
    return max(0, microseconds(end - start))


def span(micros):
    seconds, remainder = divmod(micros, 1000000)
    hours, seconds = divmod(seconds, 3600)
    minutes, seconds = divmod(seconds, 60)
    return f"{hours:02}:{minutes:02}:{seconds:02}.{remainder:06}"


def digest(value):
    encoded = json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(encoded.encode()).hexdigest()


def calculate(source):
    data = source["snapshot"]
    clarification = source["userClarification"]
    assert clarification["useScheduledStart"] and clarification["useIndividualPointExit"]
    assert clarification["suspensionViaCoordinatorWhatsAppConfirmed"]
    assert not clarification["homologationAuthorized"]
    assert clarification["beachMobilizationMinutes"] == 30
    assert clarification["beachDemobilizationMinutes"] == 0
    confirmed_names = set(clarification["confirmedOutsideRadiusNames"])
    assert confirmed_names == {"RIVALDO", "SALES"}
    zone = ZoneInfo("America/Belem")
    schedule = data["schedule"]
    assert len(schedule) == 14
    assert len({row["assignment_id"] for row in schedule}) == 14
    assert len(data["points"]) == 22
    assert len({point["id"] for point in data["points"]}) == 22
    assert all(row["shift_date"] == "2026-10-18" for row in schedule)
    assert all(row["shift_status"] == "publicado" for row in schedule)
    assert all(row["assignment_status"] == "prevista" for row in schedule)
    assert all(row["approved_minutes"] == 0 for row in schedule)
    parents = {row["revision_of_id"] for row in data["executions"] if row["revision_of_id"]}
    current = [row for row in data["executions"] if row["id"] not in parents]
    assert len(current) == 14
    assert len({row["assignment_id"] for row in current}) == 14
    assert all(row["attendance_status"] == "dispensa" and row["validation_status"] == "homologado"
               and row["approved_minutes"] == 0 for row in current)
    rows, no_points = [], []
    for shift in schedule:
        assignment = shift["assignment_id"]
        points = [row for row in data["points"] if row["assignment_id"] == assignment]
        if not points:
            no_points.append({"assignmentId": assignment, "name": shift["war_name"],
                              "scheduledStart": shift["starts_at"], "approvedMinutes": 0})
            continue
        entries = [row for row in points if row["point_type"] == "entrada"]
        exits = [row for row in points if row["point_type"] == "saida"]
        assert len(entries) == len(exits) == 1
        entry, exit_point = entries[0], exits[0]
        entry_at, exit_at = instant(entry["recorded_at"]), instant(exit_point["recorded_at"])
        start, end = instant(shift["starts_at"]), instant(shift["ends_at"])
        assert entry_at < exit_at < end
        assert microseconds(end-start) == shift["planned_minutes"]*60000000
        reports = [row for row in data["reports"] if row["assignment_id"] == assignment]
        assert len(reports) == 1
        assert instant(reports[0]["reported_exit_at"]) == exit_at
        record = next(row for row in current if row["assignment_id"] == assignment)
        evaluations = sorted([row for row in data["evaluations"] if row["assignment_id"] == assignment],
                             key=lambda row: row["version"])
        beach = shift["activity_code"] == "guarda_vida"
        mobilization = clarification["beachMobilizationMinutes"] if beach else 0
        base_start = start - timedelta(minutes=mobilization)
        base_end = min(end, exit_at)
        base = interval(base_start, base_end)
        point_bounded = interval(max(base_start, entry_at), base_end)
        raw = interval(entry_at, exit_at)
        assert 0 <= point_bounded <= base
        assert base <= shift["planned_minutes"]*60000000
        outside = exit_point["location_status"] == "fora"
        confirmed = shift["war_name"] in confirmed_names
        flags = ["Início previsto e saída individual adotados na prévia por confirmação do usuário; sem homologação."]
        if beach:
            flags += ["Mobilização de 30min confirmada pelo usuário: início considerado às 09h30. Saída individual como término, sem desmobilização adicional.",
                      "Pontos praia_livre não têm validação por raio."]
        if outside:
            flags.append("Saída fora do raio preservada no histórico; usuário confirmou considerar esta participação na prévia.")
        if shift["war_name"] == "RIVALDO":
            flags.append("Relato cita instrução na ABM, divergindo do motivo coletivo de luto.")
        if shift["war_name"] == "HAMILTON":
            flags.append("Versão vigente de zero hora contém justificativa de mobilização; não equivale a crédito.")
        if entry_at > start:
            flags.append("Entrada real após o início previsto: diferença preservada e participação considerada por confirmação expressa do usuário na prévia.")
        rows.append({
            "name": shift["war_name"], "studentNumber": shift["student_number"],
            "assignmentId": assignment, "activity": shift["activity_code"], "site": shift["site_name"],
            "scheduledStart": shift["starts_at"], "scheduledEnd": shift["ends_at"],
            "mobilizationMinutes": mobilization, "demobilizationMinutes": 0,
            "plannedMinutes": shift["planned_minutes"], "entry": entry, "exit": exit_point,
            "entryLocal": entry_at.astimezone(zone).strftime("%H:%M:%S"),
            "exitLocal": exit_at.astimezone(zone).strftime("%H:%M:%S"),
            "baseStartLocal": base_start.astimezone(zone).strftime("%H:%M:%S"),
            "rawMicros": raw, "rawDuration": span(raw),
            "baseMicros": base, "baseDuration": span(base), "baseWholeMinutes": base//60000000,
            "pointBoundedMicros": point_bounded, "pointBoundedDuration": span(point_bounded),
            "pointBoundedWholeMinutes": point_bounded//60000000,
            "earlyArrivalMicros": interval(entry_at, start),
            "lateArrivalMicros": interval(start, entry_at),
            "outsideRadiusAlert": outside,
            "exceptionConsideredByUser": confirmed,
            "exceptionReview": outside and not confirmed,
            "report": reports[0], "currentExecution": record,
            "latestEvaluation": evaluations[-1] if evaluations else None,
            "flags": flags,
        })
    assert len(rows) == 11
    assert {row["name"] for row in no_points} == {"JOAO", "SAMILO", "CAXIAS"}
    assert {row["name"] for row in rows if row["outsideRadiusAlert"]} == {"RIVALDO", "SALES"}
    assert not any(row["exceptionReview"] for row in rows)
    assert sum(row["activity"] == "guarda_vida" for row in rows) == 5
    assert sum(row["activity"] == "ar" for row in rows) == 3
    assert sum(row["activity"] == "usb" for row in rows) == 3
    totals = {}
    for label, group in [("all11", rows), ("withoutOutsideRadiusAlerts9", [r for r in rows if not r["outsideRadiusAlert"]]),
                         ("outsideRadiusAlerts2", [r for r in rows if r["outsideRadiusAlert"]])]:
        totals[label] = {"participations": len(group),
            "rawMicros": sum(row["rawMicros"] for row in group),
            "baseMicros": sum(row["baseMicros"] for row in group),
            "baseWholeMinutes": sum(row["baseWholeMinutes"] for row in group),
            "pointBoundedMicros": sum(row["pointBoundedMicros"] for row in group),
            "pointBoundedWholeMinutes": sum(row["pointBoundedWholeMinutes"] for row in group)}
    assert totals["all11"]["baseWholeMinutes"] == sum(totals[k]["baseWholeMinutes"] for k in
        ["withoutOutsideRadiusAlerts9", "outsideRadiusAlerts2"])
    return {
        "schemaVersion": 1, "serviceDate": "2026-10-18", "timezone": "America/Belem",
        "snapshotAt": data["checked_at"], "sourceSha256": digest(source),
        "previewOnly": True, "productionWrites": 0, "homologatedOrScheduleChanged": False,
        "order": {"suspensionReason": "Luto pelo falecimento de aluno-soldado.",
                  "administrativeDecisionDate": "2026-10-19",
                  "suspensionIssuedAt": None, "individualReleaseTimesConfirmed": False,
                  "coordinatorWhatsAppOrderConfirmedByUser": True,
                  "userAuthorizedScheduledStartAndIndividualExitForPreview": True,
                  "beachMobilizationConfirmedMinutes": 30,
                  "beachDemobilizationExcludedMinutes": 30,
                  "outsideRadiusParticipationsConsideredByUser": sorted(confirmed_names),
                  "pointExitsUsedAsProvisionalCeilings": True,
                  "earliestExitIsNotAssumedToBeTheOrderTime": True},
        "definitions": {
            "base": "GBM: início previsto na escala até saída individual. Praia: início previsto menos 30min de mobilização confirmada (09h30) até saída individual, sem desmobilização adicional. Critério confirmado pelo usuário para 18/10/2026.",
            "pointBoundedComparison": "Comparação documental que começa no maior entre início previsto e ponto de entrada; explicita a diferença de Sales sem substituir o critério solicitado.",
            "rounding": "Minutos completos por participação para a prévia; segundos e microssegundos preservados. Não define a regra definitiva de homologação.",
            "mobilizationOnly": "Incluídos 30min anteriores para cada uma das cinco praias por confirmação expressa do usuário. Não há tempo adicional após a saída.",
            "previewStatus": "Rivaldo e Sales considerados por confirmação expressa do usuário, com fatos originais preservados. Homologação ainda não autorizada nesta etapa."},
        "rows": sorted(rows, key=lambda row: row["studentNumber"]), "noPointNightAssignments": no_points,
        "totals": totals,
        "inputHashes": {"schedule": digest(schedule), "points": digest(data["points"]),
                        "executions": digest(data["executions"]), "reports": digest(data["reports"]),
                        "evaluations": digest(data["evaluations"])},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    result = calculate(json.loads(args.input.read_text()))
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2)+"\n")
    print(json.dumps({"previewOnly": True, "productionWrites": 0, "totals": result["totals"]}))


if __name__ == "__main__":
    main()
