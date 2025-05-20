"use client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useState, useMemo } from "react"
import { useFormik, FormikProvider, ErrorMessage } from "formik"
import { useMutation, useQuery, useQueryClient } from "react-query"
import { toast } from "react-toastify"
import { ArrowLeft, Loader, Mail } from "lucide-react"
// import { roleValidationSchema } from "@/validation/validations";
// import { addRole, addSite, permissionList } from "@/actions/authAction";
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { handleApiError } from "@/lib/validation"
import { addSite, citiesList, countriesList, stateList } from "@/actions/authAction"
import { InputIcon } from "@/components/ui/input-icon"
import { InputPassWord } from "@/components/ui/input-password"
import PhoneInput from "@/components/ui/phone-input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import GoogleMapModal from "@/modals/GoogleMapModal"

const AddSite = ({ t }: { t: (key: string) => string }) => {
    const queryClient = useQueryClient()
    const [btnLoading, setBtnLoading] = useState(false)
    const router = useRouter()
    const [isLoading, setIsLoading] = useState(false)
    const [isModalOpen, setIsModalOpen] = useState<boolean>(false)
    const [locationFiledDisable, setLocationFiledDisable] = useState<boolean>(true)
    const [countryId, setCountryId] = useState<any>()
    const [stateId, setStateId] = useState<any>()
    const [allLocationData, setAllLocationData] = useState<any>()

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
        },
    )

    console.log(statesData, "countriesData")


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
        },
    )

    const formik = useFormik({
        initialValues: {
            name: "",
            email: "",
            mobile: "",
            password: "",
            address: {
                fullAddress: "",
                city: "",
                state: "",
                country: "",
                street: "",
                zipCode: "",
            },
            countryId: "",
            stateId: "",
            cityId: "",
            coordinates: [0, 0],
        },
        validateOnBlur: false,
        onSubmit: async (values) => {
            setBtnLoading(true)
            await addSiteApi(values)
        },
    })

    const { mutateAsync: addSiteApi } = useMutation(
        async (data: any) => {
            return await addSite(data)
        },
        {
            onSuccess: async (data: any) => {
                const errorStatus = data?.status
                console.log(data?.error, "data?.error")

                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError)
                } else {
                    toast.success("Site added successfully.")
                    router.push(`site/list`)
                    queryClient.invalidateQueries(["SiteList"])
                }
                setBtnLoading(false)
            },
            onError: (error) => {
                setBtnLoading(false)
            },
        },
    )

    const handleClickLocationData = (data: any) => {
        setAllLocationData(data)
        setLocationFiledDisable(false)
    }

    const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, values } = formik

    return (
        <Card className="mb-6">
            <CardHeader className="flex-row justify-between items-center space-y-0 flex-wrap gap-4">
                <CardTitle>{t("site.add_site")}</CardTitle>
                <div className="flex justify-end items-center gap-2">
                    <Button className={"ps-2"} size={"sm"} onClick={() => router.back()}>
                        <ArrowLeft className="me-1" /> Back
                    </Button>
                </div>
            </CardHeader>
            <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0">
                <div className="dialog-body">
                    <FormikProvider value={formik}>
                        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
                            <label htmlFor="name" className="block text-sm font-bold">
                                Name
                            </label>
                            <div>
                                <Input id="name" type="text" placeholder="Enter site anme" {...getFieldProps("name")} />
                                <ErrorMessage name="name" component="span" className="pt-1 text-red-600 text-md" />
                            </div>
                            <div>
                                <InputIcon
                                    type="email"
                                    prefixIcon={<Mail className="text-primary" />}
                                    labelText={"Email Address"}
                                    placeholder="Enter Email Address"
                                    {...getFieldProps("email")}
                                />
                                <ErrorMessage name="email" component="span" className="pt-1 text-red-600 text-md" />
                            </div>

                            <label htmlFor="mobile" className="block text-sm font-medium">
                                Mobile
                            </label>
                            <div>
                                <PhoneInput
                                    field={{
                                        name: "mobile",
                                        value: formik.values.mobile,
                                        onChange: (value: string) => formik.setFieldValue("mobile", value),
                                        onBlur: () => formik.setFieldTouched("mobile", true),
                                    }}
                                />
                                <ErrorMessage name="mobile" component="span" className="pt-1 text-red-600 text-md" />
                            </div>

                            <div>
                                <InputPassWord
                                    type="password"
                                    labelText={"Password"}
                                    placeholder="Enter password"
                                    {...getFieldProps("password")}
                                />
                                <ErrorMessage name="password" component="span" className="pt-1 text-red-600 text-md" />
                            </div>

                            <div>
                                <label htmlFor="countryName" className="block text-sm font-medium">
                                    Country
                                </label>
                                <Select
                                    value={getFieldProps("countryId").value}
                                    onValueChange={(value) => {
                                        setFieldValue("countryId", value)
                                        setCountryId(value)
                                        setFieldValue("stateId", "")
                                        setFieldValue("cityId", "")
                                        setStateId(undefined)
                                    }}
                                >
                                    <SelectTrigger className="input-class text-muted text-xs h-[32px]">
                                        <SelectValue placeholder="Select Country" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {countriesData?.map((country: any) => (
                                            <SelectItem key={country?._id} className="text-xs" value={country?._id}>
                                                {country?.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <ErrorMessage name="countryId" component="span" className="pt-1 text-red-600 text-sm" />
                            </div>

                            <div>
                                <label htmlFor="stateName" className="block text-sm font-medium">
                                    State
                                </label>
                                <Select
                                    value={getFieldProps("stateId").value}
                                    onValueChange={(value) => {
                                        setFieldValue("stateId", value)
                                        setStateId(value)
                                        setFieldValue("cityId", "")
                                    }}
                                >
                                    <SelectTrigger className="input-class text-muted text-xs h-[32px]">
                                        <SelectValue placeholder="Select State" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {statesData?.map((state: any) => (
                                            <SelectItem key={state?._id} className="text-xs" value={state?._id}>
                                                {state?.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <ErrorMessage name="stateId" component="span" className="pt-1 text-red-600 text-sm" />
                            </div>

                            <div>
                                <label htmlFor="cityName" className="block text-sm font-medium">
                                    City
                                </label>
                                <Select value={getFieldProps("cityId").value} onValueChange={(value) => setFieldValue("cityId", value)}>
                                    <SelectTrigger className="input-class text-muted text-xs h-[32px]">
                                        <SelectValue placeholder="Select City" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {citiesData?.map((city: any) => (
                                            <SelectItem key={city?._id} className="text-xs" value={city?._id}>
                                                {city?.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <ErrorMessage name="cityId" component="span" className="pt-1 text-red-600 text-sm" />
                            </div>

                            <div className="border-t border-border pt-4">
                                <Button type="submit" disabled={btnLoading} className="w-full">
                                    {btnLoading ? <Loader /> : "Submit"}
                                </Button>
                            </div>
                        </form>
                    </FormikProvider>
                </div>
                <GoogleMapModal
                    open={isModalOpen}
                    close={() => setIsModalOpen(false)}
                    handleClickLocationData={handleClickLocationData}
                    locationData={allLocationData}
                />
            </CardContent>
        </Card>
    )
}

export default AddSite
