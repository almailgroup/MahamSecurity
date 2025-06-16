type PageProps = {
    params: Promise<lngProps>;
};

type lngProps = { lng: string };

type TranslationFunction = (key: string, options?: any) => string;

