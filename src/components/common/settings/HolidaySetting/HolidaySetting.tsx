import { useEffect, useMemo, useState } from "react";
import { FormikProvider, useFormik, ErrorMessage } from "formik";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Camera, Loader, Mail, User } from "lucide-react";
import { Label } from "@/components/ui/label"
import { DataResponse, getProfile, updateCredential, updateProfile } from "@/actions/authAction";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import Image from "next/image";
import { createZodValidator, handleApiError } from "@/lib/validation";

const HolidaySetting = ({ t }: { t: (key: string) => string }) => {




    return (
        <Card>
            <CardHeader className="pb-0 xl:pb-0">

            </CardHeader>
            <CardContent>
                {/* <FormikProvider value={formik}> */}
                {/* <form onSubmit={handleSubmit}>
                       
                        
                    </form> */}
                {/* </FormikProvider> */}


            </CardContent>
        </Card>
    );
}

export default HolidaySetting;