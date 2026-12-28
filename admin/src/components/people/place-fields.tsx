"use client";

import { useTransition } from "react";

import { Select } from "@/components/ui/fields";
import { useI18n } from "@/i18n/client";
import type { Choice } from "@/lib/people/person-details";
import { goToSignIn } from "@/lib/use-server-form";
import { loadCityChoices, loadStateChoices } from "@/server/actions/people-employees";

export type PlaceState = {
  countryId: string;
  stateId: string;
  cityId: string;
  states: Choice[];
  cities: Choice[];
};

export const emptyPlace: PlaceState = { countryId: "", stateId: "", cityId: "", states: [], cities: [] };

/** The chosen names, sent with the ids (the server stores both). */
export function placeNames(place: PlaceState, countries: Choice[]) {
  const label = (list: Choice[], value: string) => list.find((entry) => entry.value === value)?.label ?? "";
  return { country: label(countries, place.countryId), state: label(place.states, place.stateId), city: label(place.cities, place.cityId) };
}

/**
 * Country, then state, then city. Each choice loads the next list from the server
 * (GET /countries/list-states and /list-cities); changing one clears the ones after it.
 */
export function PlaceFields({
  names,
  countries,
  value,
  onChange,
  errors,
  countryOptional,
}: {
  /** The form field names for the country, state and city. */
  names: { country: string; state: string; city: string };
  countries: Choice[];
  value: PlaceState;
  onChange: (next: PlaceState) => void;
  errors: { country?: string; state?: string; city?: string };
  countryOptional?: boolean;
}) {
  const { t, locale } = useI18n();
  const [loading, start] = useTransition();

  const chooseCountry = (countryId: string) => {
    onChange({ countryId, stateId: "", cityId: "", states: [], cities: [] });
    if (!countryId) return;
    start(async () => {
      const result = await loadStateChoices(countryId);
      if (!result.ok && result.error.kind === "signedOut") return goToSignIn(locale);
      onChange({ countryId, stateId: "", cityId: "", states: result.ok ? result.data : [], cities: [] });
    });
  };

  const chooseState = (stateId: string) => {
    onChange({ ...value, stateId, cityId: "", cities: [] });
    if (!stateId) return;
    start(async () => {
      const result = await loadCityChoices(stateId);
      if (!result.ok && result.error.kind === "signedOut") return goToSignIn(locale);
      onChange({ ...value, stateId, cityId: "", cities: result.ok ? result.data : [] });
    });
  };

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
      <Select
        name={names.country}
        label={t("companies.employee.country")}
        optional={countryOptional}
        value={value.countryId}
        error={errors.country}
        onChange={(event) => chooseCountry(event.target.value)}
        options={[{ value: "", label: t("companyPeople.form.choose") }, ...countries]}
      />
      <Select
        name={names.state}
        label={t("companies.employee.state")}
        optional
        value={value.stateId}
        error={errors.state}
        help={loading && value.states.length === 0 && value.countryId ? t("common.loading") : undefined}
        onChange={(event) => chooseState(event.target.value)}
        options={[{ value: "", label: value.states.length > 0 ? t("companyPeople.form.choose") : t("companyPeople.form.noChoices") }, ...value.states]}
      />
      <Select
        name={names.city}
        label={t("companies.employee.city")}
        optional
        value={value.cityId}
        error={errors.city}
        help={loading && value.cities.length === 0 && value.stateId ? t("common.loading") : undefined}
        onChange={(event) => onChange({ ...value, cityId: event.target.value })}
        options={[{ value: "", label: value.cities.length > 0 ? t("companyPeople.form.choose") : t("companyPeople.form.noChoices") }, ...value.cities]}
      />
    </div>
  );
}
