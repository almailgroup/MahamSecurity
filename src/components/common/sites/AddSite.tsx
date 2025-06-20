"use client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useState, useMemo, useEffect, useCallback } from "react"
import { useFormik, FormikProvider, ErrorMessage } from "formik"
import { useMutation, useQuery, useQueryClient } from "react-query"
import { toast } from "react-toastify"
import { ArrowLeft, Loader, LocateFixed, Mail } from "lucide-react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { createZodValidator, handleApiError } from "@/lib/validation"
import { citiesList, countriesList, stateList } from "@/actions/authAction"
import { addSite } from "@/actions/siteAction"
import { InputIcon } from "@/components/ui/input-icon"
import { InputPassWord } from "@/components/ui/input-password"
import PhoneInput from "@/components/ui/phone-input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
// import GoogleMapModal from "@/modals/GoogleMapModal"
import { siteValidationSchema } from "@/validation/validations"

const AddSite = ({ t }: { t: (key: string) => string }) => {
    const [btnLoading, setBtnLoading] = useState(false)
    const router = useRouter()
    const [isModalOpen, setIsModalOpen] = useState<boolean>(false)
    const [locationFiledDisable, setLocationFiledDisable] = useState<boolean>(true)
    const [countryId, setCountryId] = useState<any>()
    const [stateId, setStateId] = useState<any>()
    const [allLocationData, setAllLocationData] = useState<any>()
    const schema = siteValidationSchema(t);

    // country list
    const { data: countriesData, isFetching: countryFetching } = useQuery(
        useMemo(() => ["list-countries"], []),
        async () => {
            const response = await countriesList({ params: { isAll: 1 } })
            return response?.data
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        },
    )

    // state list
    const { data: statesData, isFetching: stateFetching } = useQuery(
        useMemo(() => ["list-states", countryId], [countryId]),
        async () => {
            if (countryId) {
                const response = await stateList(countryId)
                return response?.data
            }
        },
        {
            enabled: !!countryId,
            refetchOnWindowFocus: false,
        },
    )

    // city list
    const { data: citiesData, isFetching: cityFetching } = useQuery(
        useMemo(() => ["list-cities", stateId], [stateId]),
        async () => {
            if (stateId) {
                const response = await citiesList(stateId)
                return response?.data
            }
        },
        {
            enabled: !!stateId,
            refetchOnWindowFocus: false,
        },
    )

    const formik = useFormik({
        initialValues: {
            name: "",
            email: "",
            mobile: "",
            password: "",
            address: "",
            // street: "",
            city: "",
            state: "",
            country: "",
            // zipcode: "",
            countryId: "",
            stateId: "",
            cityId: "",
            // coordinates: [0, 0],
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            try {
                await addSiteApi(values)
            } catch (error) {
                setBtnLoading(false);
            }
        },
    })

    // Add Site
    const { mutateAsync: addSiteApi } = useMutation(
        async (data: any) => {
            return await addSite(data)
        },
        {
            onSuccess: async (data: any) => {
                const errorStatus = data?.status
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError)
                } else {
                    toast.success(data.message)
                    router.push(`list`)
                }
                setBtnLoading(false)
            },
            onError: (error) => {
                setBtnLoading(false)
            },
        },
    )

    // Helper function to find country name by ID
    const getCountryName = (countryId: string) => {
        const country = countriesData?.find((c: any) => c._id === countryId)
        return country?.name || ""
    }

    // Helper function to find state name by ID
    const getStateName = (stateId: string) => {
        const state = statesData?.find((s: any) => s._id === stateId)
        return state?.name || ""
    }

    // Helper function to find city name by ID
    const getCityName = (cityId: string) => {
        const city = citiesData?.find((c: any) => c._id === cityId)
        return city?.name || ""
    }

    // const handleCountryChange = useCallback(
    //     (value: string) => {
    //         const countryName = getCountryName(value)
    //         formik.setFieldValue("countryId", value)
    //         formik.setFieldValue("country", countryName)
    //         setCountryId(value)
    //         formik.setFieldTouched("countryId", false)
    //         formik.setFieldValue("stateId", "")
    //         formik.setFieldValue("state", "")
    //         formik.setFieldValue("cityId", "")
    //         formik.setFieldValue("city", "")
    //         setStateId("")
    //     },
    //     [formik.setFieldValue, setCountryId, setStateId],
    // )

    // // Memoize the country select component
    // const CountrySelect = useMemo(
    //     () => (
    //         <div>
    //             <label className="block text-md font-medium mb-2">{t("site.country")}</label>
    //             <Select value={formik.values.countryId} onValueChange={handleCountryChange}>
    //                 <SelectTrigger className="input-class h-10 text-md">
    //                     <SelectValue placeholder={t("site.select_country")} />
    //                 </SelectTrigger>
    //                 <SelectContent>
    //                     {countriesData?.map((country: any) => (
    //                         <SelectItem key={country._id} value={country._id} className="text-md">
    //                             {country.name}
    //                         </SelectItem>
    //                     ))}
    //                 </SelectContent>
    //             </Select>
    //             <ErrorMessage name="countryId" component="p" className="text-red-600 text-md mt-1" />
    //         </div>
    //     ),
    //     [formik.values.countryId, countriesData, handleCountryChange, t],
    // )

    // const handleStateChange = useCallback(
    //     (value: string) => {
    //         formik.setFieldValue("stateId", value)
    //         formik.setFieldValue("state", getStateName(value))
    //         setStateId(value)
    //         formik.setFieldValue("cityId", "")
    //         formik.setFieldValue("city", "")
    //     },
    //     [formik.setFieldValue, setStateId],
    // )

    // const StateSelect = useMemo(
    //     () => (
    //         <div>
    //             <label className="block text-md font-medium mb-2">{t("site.state")}</label>
    //             <Select value={formik.values.stateId} onValueChange={handleStateChange} disabled={!countryId || stateFetching}>
    //                 <SelectTrigger className="input-class h-10 text-md">
    //                     <SelectValue placeholder={t("site.select_state")} />
    //                 </SelectTrigger>
    //                 <SelectContent>
    //                     {statesData && statesData.length > 0 ? (
    //                         statesData?.map((state: any) => (
    //                             <SelectItem key={state._id} value={state._id} className="text-md">
    //                                 {state.name}
    //                             </SelectItem>
    //                         ))
    //                     ) : (
    //                         <div className="px-3 py-2 text-sm text-muted-foreground">{t("general_module.no_state_found")}</div>
    //                     )}
    //                 </SelectContent>
    //             </Select>
    //             <ErrorMessage name="stateId" component="p" className="text-red-600 text-md mt-1" />
    //         </div>
    //     ),
    //     [formik.values.stateId, statesData, handleStateChange, t],
    // )

    // const handleCityChange = useCallback(
    //     (value: string) => {
    //         formik.setFieldValue("cityId", value)
    //         formik.setFieldValue("city", getCityName(value))
    //     },
    //     [formik.setFieldValue],
    // )

    // const CitySelect = useMemo(
    //     () => (
    //         <div>
    //             <label className="block text-md font-medium mb-2">{t("site.city")}</label>
    //             <Select value={formik.values.cityId} onValueChange={handleCityChange} disabled={!stateId || cityFetching}>
    //                 <SelectTrigger className="input-class h-10 text-md">
    //                     <SelectValue placeholder={t("site.select_city")} />
    //                 </SelectTrigger>
    //                 <SelectContent>
    //                     {citiesData && citiesData.length > 0 ? (
    //                         citiesData?.map((city: any) => (
    //                             <SelectItem key={city._id} value={city._id} className="text-md">
    //                                 {city.name}
    //                             </SelectItem>
    //                         ))
    //                     ) : (
    //                         <div className="px-3 py-2 text-sm text-muted-foreground">{t("general_module.no_city_found")}</div>
    //                     )}
    //                 </SelectContent>
    //             </Select>
    //             <ErrorMessage name="cityId" component="p" className="text-red-600 text-md mt-1" />
    //         </div>
    //     ),
    //     [formik.values.cityId, citiesData, handleCityChange, t],
    // )


    // const handleClickLocationData = (data: any) => {
    //     if (data) {
    //         setAllLocationData(data)

    //         // Update form fields with the location data
    //         const locationDetails = data.locationDetails;
    //         const formattedAddress = data.formattedAdd;

    //         // Set the main address field
    //         setFieldValue("address", formattedAddress || "");

    //         // Set individual address components
    //         if (locationDetails) {
    //             setFieldValue("street", locationDetails.address1 || locationDetails.street || "");
    //             setFieldValue("city", locationDetails.city || locationDetails.locality || "");
    //             setFieldValue("state", locationDetails.state || "");
    //             setFieldValue("country", locationDetails.country || "");
    //             setFieldValue("zipcode", locationDetails.zipCode || "");

    //             // Auto-select corresponding country, state, and city from dropdowns
    //             autoSelectLocationDropdowns(locationDetails);
    //         }
    //         // Set coordinates
    //         if (data.markerPosition) {
    //             setFieldValue("coordinates", [data.markerPosition.lng, data.markerPosition.lat]);
    //         }
    //         setLocationFiledDisable(false)
    //     }
    // }

    // // Auto select country, state, and city when selecting location
    // const autoSelectLocationDropdowns = async (locationDetails: any) => {
    //     try {
    //         // 1. Find and select country
    //         if (locationDetails.country && countriesData) {
    //             const matchedCountry = countriesData.find((country: any) =>
    //                 country.name.toLowerCase() === locationDetails.country.toLowerCase()
    //             );

    //             if (matchedCountry) {
    //                 setFieldValue("countryId", matchedCountry._id);
    //                 setCountryId(matchedCountry._id);

    //                 // Wait a bit for state data to load
    //                 setTimeout(async () => {
    //                     // 2. Find and select state
    //                     if (locationDetails.state) {
    //                         const stateResponse = await stateList(matchedCountry._id);
    //                         const statesData = stateResponse?.data;

    //                         if (statesData) {
    //                             const matchedState = statesData.find((state: any) =>
    //                                 state.name.toLowerCase() === locationDetails.state.toLowerCase()
    //                             );

    //                             if (matchedState) {
    //                                 setFieldValue("stateId", matchedState._id);
    //                                 setStateId(matchedState._id);

    //                                 // Wait a bit for city data to load
    //                                 setTimeout(async () => {
    //                                     // 3. Find and select city
    //                                     if (locationDetails.city || locationDetails.locality) {
    //                                         const cityResponse = await citiesList(matchedState._id);
    //                                         const citiesData = cityResponse?.data;

    //                                         if (citiesData) {
    //                                             const cityName = locationDetails.city || locationDetails.locality;
    //                                             const matchedCity = citiesData.find((city: any) =>
    //                                                 city.name.toLowerCase() === cityName.toLowerCase()
    //                                             );

    //                                             if (matchedCity) {
    //                                                 setFieldValue("cityId", matchedCity._id);
    //                                             }
    //                                         }
    //                                     }
    //                                 }, 500);
    //                             }
    //                         }
    //                     }
    //                 }, 500);
    //             }
    //         }
    //     } catch (error) {
    //         console.error("Error auto-selecting location dropdowns:", error);
    //     }
    // }

    // const handleFindLocation = () => {
    //     setIsModalOpen(true);
    // };

    const { handleSubmit, getFieldProps, setFieldError, setFieldValue, values } = formik

    return (
        <Card className="mb-6">
            <CardHeader className="flex-row justify-end items-center space-y-0 flex-wrap gap-4">
                {/* <CardTitle>{t("site.add_site")}</CardTitle> */}
                <div className="flex justify-end items-center gap-2">
                    <Button className={"ps-2"} size={"sm"} onClick={() => router.back()}>
                        <ArrowLeft className="me-1" /> {t("general_module.back")}
                    </Button>
                </div>
            </CardHeader>
            <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0">
                <div className="dialog-body">
                    <FormikProvider value={formik}>
                        <form onSubmit={handleSubmit} className="space-y-6 px-6 py-4">
                            {/* Form Fields Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                {/* Name */}
                                <div>
                                    <label htmlFor="name" className="block text-md font-medium mb-2">{t("site.site_name")}</label>
                                    <InputIcon id="name" type="text" placeholder={t("site.enter_site_name")} {...getFieldProps("name")}
                                        onKeyDown={(e) => {
                                            const allowedRegex = /^[a-zA-Z0-9 ]$/;
                                            if (
                                                // allow control keys
                                                e.key.length === 1 &&
                                                !allowedRegex.test(e.key)
                                            ) {
                                                e.preventDefault();
                                            }
                                        }}
                                    />
                                    <ErrorMessage name="name" component="p" className="text-red-600 text-md mt-1" />
                                </div>

                                {/* Email */}
                                <div>
                                    <label className="block text-md font-medium mb-2">{t("site.email")}</label>
                                    <InputIcon
                                        type="email"
                                        prefixIcon={<Mail className="text-primary" />}
                                        placeholder={t("site.enter_email")}
                                        {...getFieldProps("email")}
                                        autoComplete="off"
                                    />
                                    <ErrorMessage name="email" component="p" className="text-red-600 text-md mt-1" />
                                </div>

                                {/* Mobile */}
                                <div>
                                    <label className="block text-md font-medium mb-2">{t("site.mobile")}</label>
                                    <PhoneInput
                                        field={{
                                            name: "mobile",
                                            value: formik.values.mobile,
                                            onChange: (value: string) => formik.setFieldValue("mobile", value),
                                            onBlur: () => formik.setFieldTouched("mobile", true),
                                        }}
                                    />
                                    <ErrorMessage name="mobile" component="p" className="text-red-600 text-md mt-1" />
                                </div>

                                {/* Password */}
                                <div>
                                    <label className="block text-md font-medium mb-2">{t("site.password")}</label>
                                    <InputPassWord
                                        type="password"
                                        placeholder={t("site.enter_password")}
                                        {...getFieldProps("password")}
                                    />
                                    <ErrorMessage name="password" component="p" className="text-red-600 text-md mt-1" />
                                </div>

                                {/* Location */}
                                <div>
                                    <label className="block text-md font-medium mb-2">{t("site.address")}</label>
                                    <div className="relative">
                                        <InputIcon
                                            id="address"
                                            type="text"
                                            placeholder={t("site.enter_address")}
                                            {...getFieldProps("address")}
                                        // disabled={locationFiledDisable}
                                        />
                                        {/* <span className="absolute top-1/2 right-4 -translate-y-1/2">
                                            <LocateFixed
                                                className="w-6 h-6 text-primary cursor-pointer"
                                                onClick={handleFindLocation}
                                            />
                                        </span> */}
                                    </div>
                                    <ErrorMessage name="address" component="p" className="text-red-600 text-md mt-1" />
                                </div>

                                {/* Country */}
                                <div>
                                    {/* {CountrySelect} */}
                                    <label className="block text-md font-medium mb-2">{t("site.country")}</label>
                                    <Select
                                        value={getFieldProps("countryId").value}
                                        onValueChange={(value) => {
                                            setFieldValue("countryId", value)
                                            setFieldValue("country", getCountryName(value)) // Set country name
                                            setCountryId(value)
                                            setFieldValue("stateId", "")
                                            setFieldValue("state", "") // Clear state name
                                            setFieldValue("cityId", "")
                                            setFieldValue("city", "") // Clear city name
                                            setStateId(undefined)
                                        }}
                                    >
                                        <SelectTrigger className="input-class h-10 text-md">
                                            <SelectValue placeholder={t("site.select_country")} />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {countriesData?.map((country: any) => (
                                                <SelectItem key={country._id} value={country._id} className="text-md">
                                                    {country.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <ErrorMessage name="countryId" component="p" className="text-red-600 text-md mt-1" />
                                </div>

                                {/* State */}
                                <div>
                                    {/* {StateSelect} */}
                                    <label className="block text-md font-medium mb-2">{t("site.state")}</label>
                                    <Select
                                        value={getFieldProps("stateId").value}
                                        onValueChange={(value) => {
                                            setFieldValue("stateId", value)
                                            setFieldValue("state", getStateName(value)) // Set state name
                                            setStateId(value)
                                            setFieldValue("cityId", "")
                                            setFieldValue("city", "") // Clear city name
                                        }}
                                        disabled={!countryId}
                                    >
                                        <SelectTrigger className="input-class h-10 text-md">
                                            <SelectValue placeholder={t("site.select_state")} />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {/* {statesData && statesData.length > 0 ? (
                                                statesData?.map((state: any) => (
                                                    <SelectItem key={state._id} value={state._id} className="text-md">
                                                        {state.name}
                                                    </SelectItem>
                                                ))
                                            ) : (
                                                <div className="px-3 py-2 text-sm text-muted-foreground">{t("general_module.no_state_found")}</div>
                                            )} */}


                                            {statesData?.length == 0 ? (
                                                <div className="px-3 py-2 text-sm text-muted-foreground">
                                                    {t("site.this_country_has_not_state")}
                                                </div>
                                            ) :
                                                (!countryId ? (
                                                    <div className="px-3 py-2 text-sm text-muted-foreground">
                                                        {t("site.select_country_first")}
                                                    </div>
                                                ) : statesData && statesData?.length > 0 ? (
                                                    statesData?.map((state: any) => (
                                                        <SelectItem key={state._id} value={state._id} className="text-md">
                                                            {state.name}
                                                        </SelectItem>
                                                    ))
                                                ) : (""))}




                                        </SelectContent>
                                    </Select>
                                    <ErrorMessage name="stateId" component="p" className="text-red-600 text-md mt-1" />
                                </div>

                                {/* City */}
                                <div>
                                    {/* {CitySelect} */}
                                    <label className="block text-md font-medium mb-2">{t("site.city")}</label>
                                    <Select
                                        value={getFieldProps("cityId").value}
                                        onValueChange={(value) => {
                                            setFieldValue("cityId", value)
                                            setFieldValue("city", getCityName(value)) // Set city name
                                        }}
                                        disabled={!countryId}
                                    >
                                        <SelectTrigger className="input-class h-10 text-md">
                                            <SelectValue placeholder={t("site.select_city")} />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {/* {citiesData && citiesData.length > 0 ? (
                                                citiesData?.map((city: any) => (
                                                    <SelectItem key={city._id} value={city._id} className="text-md">
                                                        {city.name}
                                                    </SelectItem>
                                                ))
                                            ) : (
                                                <div className="px-3 py-2 text-sm text-muted-foreground">{t("general_module.no_city_found")}</div>
                                            )} */}

                                            {
                                                stateFetching ? (
                                                    <div className="px-3 py-2 text-sm text-muted-foreground">
                                                        Loading ...
                                                    </div>
                                                ) : (statesData?.length == 0 ? (
                                                    cityFetching ? (
                                                        <div className="px-3 py-2 text-sm text-muted-foreground">
                                                            Loading cities...
                                                        </div>
                                                    ) : (
                                                        citiesData && citiesData.length > 0 ? (
                                                            citiesData?.map((city: any) => (
                                                                <SelectItem key={city._id} value={city._id} className="text-md">
                                                                    {city.name}
                                                                </SelectItem>
                                                            ))
                                                        ) : (
                                                            <div className="px-3 py-2 text-sm text-muted-foreground">
                                                                {t("site.this_country_has_not_city")}
                                                            </div>
                                                        )
                                                    )
                                                ) : (

                                                    !stateId ? (
                                                        <div className="px-3 py-2 text-sm text-muted-foreground">
                                                            {t("site.select_state_first")}
                                                        </div>
                                                    ) : (
                                                        cityFetching ? (
                                                            <div className="px-3 py-2 text-sm text-muted-foreground">
                                                                Loading cities...
                                                            </div>
                                                        ) : (
                                                            citiesData && citiesData.length > 0 ? (
                                                                citiesData?.map((city: any) => (
                                                                    <SelectItem key={city._id} value={city._id} className="text-md">
                                                                        {city.name}
                                                                    </SelectItem>
                                                                ))
                                                            ) : (
                                                                <div className="px-3 py-2 text-sm text-muted-foreground">
                                                                    {t("site.this_state_has_not_city")}
                                                                </div>
                                                            )
                                                        )
                                                    )


                                                )
                                                )
                                            }




                                            {/* 
                                            {statesData?.length == 0 && citiesData?.length == 0 ? (
                                                <div className="px-3 py-2 text-sm text-muted-foreground">
                                                    This state has no cities
                                                </div>
                                            ) :
                                                (!stateId ? (
                                                    <div className="px-3 py-2 text-sm text-muted-foreground">
                                                        {t("site.select_state_first") || "Please select a state first"}
                                                    </div>
                                                ) : cityFetching ? (
                                                    <div className="px-3 py-2 text-sm text-muted-foreground">
                                                        Loading cities...
                                                    </div>
                                                ) : citiesData && citiesData.length > 0 ? (
                                                    citiesData?.map((city: any) => (
                                                        <SelectItem key={city._id} value={city._id} className="text-md">
                                                            {city.name}
                                                        </SelectItem>
                                                    ))
                                                ) : (""))} */}



                                        </SelectContent>
                                    </Select>
                                    <ErrorMessage name="cityId" component="p" className="text-red-600 text-md mt-1" />
                                </div>
                            </div>

                            {/* Submit Button */}
                            <CardFooter className="p-0 xl:p-0 flex items-center justify-end">
                                <Button disabled={btnLoading} type="submit" className="min-w-28">
                                    {btnLoading ? <Loader /> : t("site.submit")}
                                </Button>
                            </CardFooter>
                        </form>
                    </FormikProvider>
                </div>

                {/* Google Map Modal */}
                {/* <GoogleMapModal
                    open={isModalOpen}
                    close={() => setIsModalOpen(false)}
                    handleClickLocationData={handleClickLocationData}
                    locationData={allLocationData}
                    isDisable={false}
                /> */}
            </CardContent>

        </Card>
    )
}

export default AddSite