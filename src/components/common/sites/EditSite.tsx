"use client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useState, useMemo, useEffect } from "react"
import { useFormik, FormikProvider, ErrorMessage } from "formik"
import { useMutation, useQuery, useQueryClient } from "react-query"
import { toast } from "react-toastify"
import { ArrowLeft, Loader, LocateFixed, Mail } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { createZodValidator, handleApiError } from "@/lib/validation"
import { citiesList, countriesList, editSite, getOneSite, stateList } from "@/actions/authAction"
import { InputIcon } from "@/components/ui/input-icon"
import PhoneInput from "@/components/ui/phone-input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import GoogleMapModal from "@/modals/GoogleMapModal"
import { siteValidationSchema } from "@/validation/validations"

const EditSite = ({ t }: { t: (key: string) => string }) => {
    const queryClient = useQueryClient()
    const [btnLoading, setBtnLoading] = useState(false)
    const router = useRouter()
    const [isLoading, setIsLoading] = useState(false)
    const [isModalOpen, setIsModalOpen] = useState<boolean>(false)
    const [locationFiledDisable, setLocationFiledDisable] = useState<boolean>(true)
    const [countryId, setCountryId] = useState<any>()
    const [stateId, setStateId] = useState<any>()
    const [allLocationData, setAllLocationData] = useState<any>()
    const schema = siteValidationSchema(t);
    const searchParams = useSearchParams();
    const siteId: any = searchParams.get("id");
    const [isInitialized, setIsInitialized] = useState(false);

    // Get site details
    const getSiteDetailsQueryKey = useMemo(() => ["get-site-details", siteId], [siteId]);
    const { data: siteData, isFetching: siteFetching } = useQuery(
        getSiteDetailsQueryKey,
        async () => {
            const response = await getOneSite(siteId);
            return response?.data
        },
        {
            enabled: !!siteId,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        },
    )

    // country list
    const listCountriesQueryKey: [string] = useMemo(() => ["list-countries"], [])
    const { data: countriesData, isFetching: countryFetching } = useQuery(
        listCountriesQueryKey,
        async () => {
            const response = await countriesList({ params: { isAll: 1 } })
            return response?.data
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        },
    )

    // state list
    const listStatesQueryKey: [string, any] = useMemo(() => ["list-states", countryId], [countryId])
    const { data: statesData, isFetching: stateFetching } = useQuery(
        listStatesQueryKey,
        async () => {
            if (countryId) {
                const response = await stateList(countryId)
                return response?.data
            }
        },
        {
            enabled: !!countryId,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        },
    )

    // city list
    const listCityQueryKey: [string, any] = useMemo(() => ["list-cities", stateId], [stateId])
    const { data: citiesData, isFetching: cityFetching } = useQuery(
        listCityQueryKey,
        async () => {
            if (stateId) {
                const response = await citiesList(stateId)
                return response?.data
            }
        },
        {
            enabled: !!stateId,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        },
    )
    const site = siteData;

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            siteId: siteId,
            name: site?.name || "",
            email: site?.email || "",
            mobile: site?.mobile || "",
            address: site?.address?.fullAddress || "",
            street: site?.address?.street || "",
            city: site?.address?.city || "",
            state: site?.address?.state || "",
            country: site?.address?.country || "",
            zipcode: site?.address?.zipCode || "",
            countryId: site?.countryId || "",
            stateId: site?.stateId || "",
            cityId: site?.cityId || "",
            coordinates: site?.location?.coordinates || [0, 0],
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            try {
                await editSiteApi({ ...values, siteId })
            } catch (error) {
                setBtnLoading(false);
            }
        },
    })

    useEffect(() => {
        if (siteData) {
            const site = siteData;
            // Set location data for map
            if (site.location?.coordinates) {
                setAllLocationData({
                    markerPosition: {
                        lat: site.location.coordinates[1],
                        lng: site.location.coordinates[0]
                    },
                    locationDetails: {
                        country: site.address?.country,
                        state: site.address?.state,
                        city: site.address?.city,
                        street: site.address?.street,
                        zipCode: site.address?.zipCode,
                        address1: site.address?.street
                    },
                    formattedAdd: site.address?.fullAddress
                });
            }
        }
    }, [siteData]);

    useEffect(() => {
        if (siteData) {
            console.log(siteData.cityId, "jjjjjjjjjjjjjjjj");
            
            // Set country ID first
            if (siteData.countryId) {
                setCountryId(siteData.countryId)
                setFieldValue("countryId", siteData.countryId)
            }

            // Set state ID after country is set
            if (siteData.stateId) {
                setStateId(siteData.stateId)
                setFieldValue("stateId", siteData.stateId)
            }

            // Set city ID after state is set
            if (siteData.cityId) {
                setFieldValue("cityId", siteData.cityId)
            }

            // Enable location field if address exists
            if (siteData.address?.fullAddress) {
                setLocationFiledDisable(false)
            }
        }
    }, [siteData])

    // Edit Site
    const { mutateAsync: editSiteApi } = useMutation(
        async (data: any) => {
            return await editSite(data);
        },
        {
            onSuccess: async (data: any) => {
                console.log(data, "data");

                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    console.log(data.error, "pooja");

                    handleApiError(data?.error, setFieldError);
                } else {
                    toast.success("Site updated successfully.");
                    router.push(`list`);
                }
                setBtnLoading(false);
            },
            onError: (error) => {
                console.log(error, "errorrrrrrrrr");

                setBtnLoading(false);
            },
        }
    );

    const handleClickLocationData = (data: any) => {
        if (data) {
            setAllLocationData(data)

            // Update form fields with the location data
            const locationDetails = data.locationDetails;
            const formattedAddress = data.formattedAdd;

            // Set the main address field
            setFieldValue("address", formattedAddress || "");

            // Set individual address components
            if (locationDetails) {
                setFieldValue("street", locationDetails.address1 || locationDetails.street || "");
                setFieldValue("city", locationDetails.city || locationDetails.locality || "");
                setFieldValue("state", locationDetails.state || "");
                setFieldValue("country", locationDetails.country || "");
                setFieldValue("zipcode", locationDetails.zipCode || "");

                // Auto-select corresponding country, state, and city from dropdowns
                autoSelectLocationDropdowns(locationDetails);
            }
            // Set coordinates
            if (data.markerPosition) {
                setFieldValue("coordinates", [data.markerPosition.lng, data.markerPosition.lat]);
            }
            setLocationFiledDisable(false)
        }
    }

    // Auto select country, state, and city when selecting location
    const autoSelectLocationDropdowns = async (locationDetails: any) => {
        try {
            // 1. Find and select country
            if (locationDetails.country && countriesData) {
                const matchedCountry = countriesData.find((country: any) =>
                    country.name.toLowerCase() === locationDetails.country.toLowerCase()
                );

                if (matchedCountry) {
                    setFieldValue("countryId", matchedCountry._id);
                    setCountryId(matchedCountry._id);

                    // Wait a bit for state data to load
                    setTimeout(async () => {
                        // 2. Find and select state
                        if (locationDetails.state) {
                            const stateResponse = await stateList(matchedCountry._id);
                            const statesData = stateResponse?.data;

                            if (statesData) {
                                const matchedState = statesData.find((state: any) =>
                                    state.name.toLowerCase() === locationDetails.state.toLowerCase()
                                );

                                if (matchedState) {
                                    setFieldValue("stateId", matchedState._id);
                                    setStateId(matchedState._id);

                                    // Wait a bit for city data to load
                                    setTimeout(async () => {
                                        // 3. Find and select city
                                        if (locationDetails.city || locationDetails.locality) {
                                            const cityResponse = await citiesList(matchedState._id);
                                            const citiesData = cityResponse?.data;

                                            if (citiesData) {
                                                const cityName = locationDetails.city || locationDetails.locality;
                                                const matchedCity = citiesData.find((city: any) =>
                                                    city.name.toLowerCase() === cityName.toLowerCase()
                                                );

                                                if (matchedCity) {
                                                    setFieldValue("cityId", matchedCity._id);
                                                }
                                            }
                                        }
                                    }, 500);
                                }
                            }
                        }
                    }, 500);
                }
            }
        } catch (error) {
            console.error("Error auto-selecting location dropdowns:", error);
        }
    }

    const handleFindLocation = () => {
        setIsModalOpen(true);
    };

    const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, values } = formik

    return (
        <Card className="mb-6">
            <CardHeader className="flex-row justify-between items-center space-y-0 flex-wrap gap-4">
                <CardTitle>{t("site.edit_site")}</CardTitle>
                <div className="flex justify-end items-center gap-2">
                    <Button className={"ps-2"} size={"sm"} onClick={() => router.back()}>
                        <ArrowLeft className="me-1" /> Back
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
                                    <label htmlFor="name" className="block text-md font-medium mb-2">Site Name</label>
                                    <Input id="name" type="text" placeholder="Enter site name" {...getFieldProps("name")} />
                                    <ErrorMessage name="name" component="p" className="text-red-600 text-md mt-1" />
                                </div>

                                {/* Email */}
                                <div>
                                    <label className="block text-md font-medium mb-2">Email Address</label>
                                    <InputIcon
                                        type="email"
                                        prefixIcon={<Mail className="text-primary" />}
                                        placeholder="Enter Email Address"
                                        {...getFieldProps("email")}
                                    />
                                    <ErrorMessage name="email" component="p" className="text-red-600 text-md mt-1" />
                                </div>

                                {/* Mobile */}
                                <div>
                                    <label className="block text-md font-medium mb-2">Mobile</label>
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

                                {/* Location */}
                                <div>
                                    <label className="block text-md font-medium mb-2">Location</label>
                                    <div className="relative">
                                        <InputIcon
                                            id="address"
                                            type="text"
                                            placeholder="Enter Area and Number"
                                            {...getFieldProps("address")}
                                            disabled={locationFiledDisable}
                                        />
                                        <span className="absolute top-1/2 right-4 -translate-y-1/2">
                                            <LocateFixed
                                                className="w-6 h-6 text-primary cursor-pointer"
                                                onClick={handleFindLocation}
                                            />
                                        </span>
                                    </div>
                                    <ErrorMessage name="address" component="p" className="text-red-600 text-md mt-1" />
                                </div>

                                {/* Country */}
                                <div>
                                    <label className="block text-md font-medium mb-2">Country</label>
                                    <Select
                                        value={getFieldProps("countryId").value}
                                        onValueChange={(value) => {
                                            setFieldValue("countryId", value)
                                            setCountryId(value)
                                            setFieldValue("stateId", "")
                                            setFieldValue("cityId", "")
                                            setStateId(undefined)
                                        }}
                                        disabled={countryFetching}
                                    >
                                        <SelectTrigger className="input-class h-10 text-md">
                                            <SelectValue placeholder="Select Country" />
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
                                    <label className="block text-md font-medium mb-2">State</label>
                                    <Select
                                        value={getFieldProps("stateId").value}
                                        onValueChange={(value) => {
                                            setFieldValue("stateId", value)
                                            setStateId(value)
                                            setFieldValue("cityId", "")
                                        }}
                                        disabled={stateFetching}
                                    >
                                        <SelectTrigger className="input-class h-10 text-md">
                                            <SelectValue placeholder="Select State" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {statesData?.map((state: any) => (
                                                <SelectItem key={state._id} value={state._id} className="text-md">
                                                    {state.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <ErrorMessage name="stateId" component="p" className="text-red-600 text-md mt-1" />
                                </div>

                                {/* City */}
                                <div>
                                    <label className="block text-md font-medium mb-2">City</label>
                                    <Select
                                        value={getFieldProps("cityId").value}
                                        onValueChange={(value) => setFieldValue("cityId", value)}
                                        disabled={citiesData}
                                    >
                                        <SelectTrigger className="input-class h-10 text-md">
                                            <SelectValue placeholder="Select City" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {citiesData?.map((city: any) => (
                                                <SelectItem key={city._id} value={city._id} className="text-md">
                                                    {city.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <ErrorMessage name="cityId" component="p" className="text-red-600 text-md mt-1" />
                                </div>
                            </div>

                            {/* Submit Button */}
                            <div className="border-t border-border pt-6">
                                <Button type="submit" disabled={btnLoading} className="w-full h-10 text-sm">
                                    {btnLoading ? <Loader /> : "Submit"}
                                </Button>
                            </div>
                        </form>
                    </FormikProvider>
                </div>

                {/* Google Map Modal */}
                <GoogleMapModal
                    open={isModalOpen}
                    close={() => setIsModalOpen(false)}
                    handleClickLocationData={handleClickLocationData}
                    locationData={allLocationData}
                    isDisable={false}
                    userProfileData={siteData}
                />
            </CardContent>

        </Card>
    )
}

export default EditSite