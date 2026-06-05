type RestCountryDemonym = {
    demonyms?: {
        eng?: { m?: string; f?: string };
    };
};

let cachedNationalities: string[] | null = null;

export async function fetchNationalities(): Promise<string[]> {
    if (cachedNationalities) {
        return cachedNationalities;
    }

    const response = await fetch("https://restcountries.com/v3.1/all?fields=demonyms");
    if (!response.ok) {
        throw new Error("Failed to load nationalities");
    }

    const data = (await response.json()) as RestCountryDemonym[];
    const unique = new Set<string>();

    data.forEach((country) => {
        const demonym = country.demonyms?.eng?.m?.trim();
        if (demonym) {
            unique.add(demonym);
        }
    });

    cachedNationalities = Array.from(unique).sort((a, b) => a.localeCompare(b));
    return cachedNationalities;
}
