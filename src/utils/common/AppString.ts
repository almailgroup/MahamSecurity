export const AppString = {
    not_found: (name: string) => `${name} not found.`,
    invalid: (service: string) => `Invalid ${service}.`,
    please_enter: (service: string) => `Please enter ${service}.`,
    verified: (service: string) => `${service} verified.`,
    otp_send: (name: string) => `OTP has been successfully sent to your ${name == "mobile" ? "Mobile Number" : name == "email" ? "Email Address" : ""}.`,
    otp_resend: (name: string) => `OTP resent to your ${name} successfully.`,
    already_exist: (name: string) => `${name} already exists.`,
    failed: (name: string) => `${name} failed!`,
    uploaded: (name: string) => `${name} uploaded successfully!`,
    something_went_wrong: (name: string) =>
        `Something went wrong during ${name}!`,
    profile_updated: `Profile updated successfully.`,
    password_updated: "Password updated successfully.",
    email_updated: "Email updated successfully.",
    mobile_updated: "Mobile updated successfully.",
    payment_suceess: "Payment successfully.",

    // SERVER MESSAGES //
    server_connection_established: "SERVER CONNECTION ESTABLISHED SUCCESSFULLY",
    failure_server_connection:
        "Oops, somehow the temporary server connection has stopped.",

    // APP MESSAGES //
    app_connection_established: `BOOM..APP WORKING ON PORT: `,
    failure_app_connection: "Oops, somehow the temporary app connection stopped.",

    // DATABASE MESSAGES //
    db_connection_established: `MONGODB CONNECTION ESTABLISHED SUCCESSFULLY`,
    failure_db_connection: "Oops, somehow the temporary DB connection stopped.",

    // REDIS MESSAGES //
    redis_connection_established: `REDIS CONNECTION ESTABLISHED SUCCESSFULLY`,
    failure_redis_connection:
        "Oops, somehow the temporary Redis connection stopped.",

    // AUTH MESSAGES //
    // JWT auth
    token_not_found: "Auth token not found.",
    token_miss_match: "Invalid auth token.",
    token_expired: "Auth token expired.",
    refresh_token_expired: "Token expired.",
    generate_refresh_token: "Generatre refresh token sucessfully",
    password_miss_match: "Password does not match.",
    authentication_failed: "Authentication failed: Server error.",

    // auth
    login: (roleName: string) => `${roleName} login successfully.`,
    register: (roleName: string) => `${roleName} register successfully.`,
    logout: (roleName: string) => `${roleName} logout successfully.`,
    invalid_type: "Invalid login type",
    inactive_account: "Your account is inactive",

    // APPLE MESSAGE //
    apple_currently_in_progress:
        "Apple login is currently in progress due to some technical updates. We appreciate your patience as we work to improve your experience..",

    // PATIENT MESSAGES //
    same_password: "New password must be different from the old password.",
    first_verify: (service: string) =>
        `Please kindly verify your old ${service} first.`,
    same_number_of_current_number:
        "Please enter a different mobile number as this one is your current number.",
    same_email:
        "Please enter a different email address as this one is your current email.",
    inActive_email_forgot:
        "You can not forgot your password because admin de active your account,please contact with I-medica admin support",
    inActive_email_login: (reason: string) =>
        `You can not Login because admin de active your account due to ${reason},please contact with I-medica admin support`,

    //slot
    slot_not_doctor: "No slots available for the doctor.",
    slot_not_available: "No slots available for the selected day.",
    slot_unavailable: 'Selected time slot is unavailable. Please select another slot.',
    get_slot: "Get slots successfully.",
    booked_appointment: "Booked appointment successfully.",
    cancelled_appointment: "Appointment cancelled successfully.",
    review_successfully: "Review given successfully.",
    reschedule_submit: "Reschedule request submitted!",
    reschedule_accept: "Reschedule accepted successfully.",

    // DOCTOR MESSAGES //
    fill_above_profile: "Please fill above profile first!",
    not_valid_referral: "Please enter valid referral code",
    //slot
    not_found_appoint: "Appointment not found.",
    accept_successfully: "Appointment Accepted Successfully.",
    reject_successfully: "Appointment rejected successfully.",

    //bank
    bank_added: "Bank added successfully.",
    no_bank: "Bank not found!",
    bank_update: "Bank updated successfully.",
    bank_delete: "Bank deleted successfully.",
    insufficient_balance: "Insufficient balance in your account",
    //withdraw request
    Withdraw_transaction_request: "Withdraw transaction request send..",
    Withdraw_request_not_found: "Withdraw transaction request not found",
    Withdraw_request_already_rejected:
        "Withdraw transaction request already rejected",
    Withdraw_request_already_approved:
        "Withdraw transaction request already approved",
    reject_reason_required: "Reject Reason is required for rejection",
    invalid_status: "Invalid status changes",
    status_changed: "Status Changed successfully",

    // ADMIN MESSAGES //
    email_already_use: "Email is already in use by another admin.",
    mobile_already_use: "Mobile number is already in use by another admin.",
    password_mismatch: "Current password does not match.",
    generate_google_2fa: "Generate google 2fa successfully.",
    google_2fa_disable: "Google 2fa disabled successfully.",
    google_2fa_enable: "Google 2fa enabled successfully.",
    invalid_otp: "Google 2fa otp is invalid.",
    enable_2fa: "2fa_enable",

    doctor_id_required: "Doctor id is required.",
    qualification_id_required: "Qualification id is required.",
    doctor_not_found: "Doctor not found.",
    doctor_status_update: "Doctor status updated successfully.",
    invalid_status_change: "Invalid status changes.",
    doctor_approved: "Doctor approved successfully.",
    doctor_rejected: "Doctor rejected.",
    reason_required: "Reject reason is required.",
    patient_id_required: "Patient id is required.",
    patient_not_found: "Patient not found.",
    patient_status_update: "Patient status updated successfully.",

    product_name_already_exists: "Product name already exists.",
    product_added: "Product added successfully.",
    product_not_found: "Product not found.",
    product_update: "Product updated successfully.",
    product_status_update: "Product status updated successfully.",
    product_already_deleted: "Product already deleted.",
    product_delete: "Product deleted successfully.",
    product_details_added: "Product details added successfully.",
    invest_no_already_exists: "Invoice number already exists",
    product_details_not_found: "Product details not found.",
    product_details_update: "Product details updated successfully.",
    product_details_already_deleted: "Product details already deleted",
    product_details_delete: "Product details deleted successfully",
    product_id_required: "Product id required.",
    product_review_not_found: "Product review not found",
    product_review_already_reported: "Product review already reported",
    product_review_reported: "Product review reported successfully",

    package_already_exists: "Package already exists.",
    package_added: "Package added successfully.",
    package_not_found: "Package not found.",
    package_update: "Package updated successfully.",
    package_status_update: "Package status updated successfully.",
    package_already_deleted: "Package already deleted.",
    package_delete: "Package deleted successfully.",
    package_id_required: "Package id required.",
    product_not_create: "Product not created.",
    plan_not_create: "Plan not created.",

    agreement_not_found: "End user license agreement not found.",
    agreement_update: "End user license agreement updated successfully.",
    agreement_already_exists: "End user license agreement already exists.",
    agreement_added: "End user license agreement added successfully.",

    country_not_found: "Country not found.",
    get_country_sucess: "Country get successfully.",
    country_update_sucess: "Country update successfully.",
    countries_not_found: "Countries not found.",
    country_id_required: "Country id required.",
    state_not_found: "States not found.",
    state_id_required: "State id required.",
    cities_not_found: "Cities not found.",

    cancel_reason_already_exit: "Appointment cancel reason already exists.",
    cancel_reason_added: "Appointment cancel reason added successfully.",
    cancel_reason_not_found: "Appointment cancel reason not found.",
    cancel_reason_update: "Appointment cancel reason updated successfully.",
    cancel_reason_status_update:
        "Appointment cancel reason status updated successfully.",
    cancel_reason_already_deleted: "Appointment cancel reason already deleted.",
    cancel_reason_delete: "Appointment cancel reason deleted successfully.",
    doctor_review_id_required: "Doctor review id is required.",
    appointment_id_required: "Appointment id is required.",

    cancel_order_reason_already_exit: "Order cancel reason already exists.",
    cancel_order_reason_added: "Order cancel reason added successfully.",
    cancel_order_reason_not_found: "Order cancel reason not found.",
    cancel_order_reason_update: "Order cancel reason updated successfully.",
    cancel_order_reason_status_update:
        "Order cancel reason status updated successfully.",
    cancel_order_reason_already_deleted: "Order cancel reason already deleted.",
    cancel_order_reason_delete: "Order cancel reason deleted successfully.",

    appointment_setting_required: "Appointment setting id required.",
    appointment_setting_added: "Appointment setting added",
    appointment_setting_not_found: "Appointment setting not found.",
    appointment_setting_already_exit: "Appointment setting already exists.",
    appointment_setting_update: "Appointment setting updated successfully.",
    appointment_setting_delete: "Appointment setting deleted successfully.",
    appointment_setting_already_deleted: "Appointment setting already deleted.",
    device_update: "Device updated successfully.",
    device_not_found: "Device not found.",

    permission_name_already_exists: "Permission name already exists.",
    permission_added: "Permission added successfully.",
    permission_id_required: "Permission id required.",
    permission_delete: "Permission deleted successfully.",
    permission_update: "Permission updated successfully.",

    role_name_already_exists: "Role name already exists.",
    role_added: "Role added successfully.",
    role_id_required: "Role id required.",
    role_update: "Role updated successfully.",
    role_status_update: "Role status updated successfully.",
    role_already_assign:
        "This role is already assign to user, kindly remove from there.",
    role_delete: "Role deleted successfully.",
    role_already_deleted: "Role already deleted.",

    sub_admin_already_exists: "Sub admin already exists.",
    sub_admin_added: "Sub admin added successfully.",
    sub_admin_id_required: "Sub admin id required.",
    sub_admin_update: "Sub admin updated successfully.",
    sub_admin_status_update: "Sub admin status updated successfully.",
    not_sub_admin: "Not sub admin.",
    sub_admin_already_deleted: "Sub admin already deleted.",
    sub_admin_delete: "Sub admin deleted successfully.",
    patient_review_id_required: "Patient review id required.",

    order_not_found: "Order not found",
    order_id_required: "Order id required",
    order_status_updated: "Order status updated successfully.",
    type_required: "Type is required",
    transaction_id_required: "Transaction id required",
    send_notification: "Notification send successfully.",

    slider_added: "Slider added successfully.",
    slider_not_found: "Slider not found.",
    slider_update: "Slider updated successfully.",
    slider_title_already_exists: "Slider title already exists",
    slider_id_required: "Slider id required",
    slider_status_update: "Slider status updated successfully.",
    slider_already_deleted: "Slider already deleted.",
    slider_delete: "Slider deleted successfully.",

    coupon_discount_added: "Coupon discount added successfully.",
    coupon_discount_id_required: "Coupon discount id required.",
    coupon_discount_not_found: "Coupon discount not found.",
    coupon_discount_already_deleted: "Coupon discount already deleted.",
    coupon_discount_delete: "Coupon discount deleted successfully.",
    coupon_discount_status_update: "Coupon discount status updated successfully.",
    coupon_discount_update: "Coupon discount updated successfully.",
    support_ticket_id_required: "Support ticket id required",

    reseller_added: 'Reseller added successfully.',
    reseller_id_required: 'Reseller id required.',
    reseller_not_found: 'Reseller not found.',
    reseller_already_deleted: 'Reseller already deleted.',
    reseller_status_update: 'Reseller status updated successfully.',
    reseller_update: 'Reseller updated successfully.',
    reseller_delete: 'Reseller deleted successfully.',
    reseller_inactive_cannot_update_coupon: `This reseller is inactive so you can't change status`,
    admin_responded: 'Admin responded to ticket.',
    coupon_setting_update: 'Coupon setting updated successfully.',
    coupon_setting_added: 'Coupon setting added successfully.',
    permission_denied: 'You do not have the required permissions to access this module.',
    order_status_cannot_be_changed: 'Order status cannot be changed.',
    order_status_not_changed_confirmed_to_delivered: `You can only change the status from 'Confirmed' to either 'Shipped' or 'Cancelled'`,
    order_status_not_changed_shipped_to_confirmed: `You can only change the status from 'Shipped' to either 'Delivered' or 'Cancelled'`,
    order_status_not_changed_after_delivered: 'You can not change the status, if return facility not provided',

    // ADMIN CATEGORIES MESSAGE
    doctor_category_name_added: 'Doctor category added successfully.',
    doctor_category_name_already_exit: "Doctor category name already exists.",
    doctor_category_not_found: "Doctor category not found.",
    doctor_category_update: "Doctor category updated successfully.",
    doctor_category_status_update: "Doctor category status updated successfully.",
    doctor_category_delete: "Doctor category deleted successfully.",
    doctor_category_already_deleted: "Doctor category already deleted.",

    // ADMIN QUALIFICATION MESSAGE
    doctor_qualification_name_added:
        "Doctor qualification name added successfully.",
    doctor_qualification_name_already_exits:
        "Doctor qualification name already exists.",
    doctor_qualification_name_not_found: "Doctor qualification name not found.",
    doctor_qualification_name_update:
        "Doctor qualification name updated successfully.",
    doctor_qualification_status_update:
        "Doctor qualification name status updated successfully.",
    doctor_qualification_already_deleted:
        "Doctor qualification name already deleted successfully.",
    doctor_qualification_delete: "Doctor qualification deleted successfully.",

    // PRIVACY AND POLICY MESSAGE
    privacy_policy_not_found: "Privacy & policy not found.",
    privacy_policy_update: "Privacy & policy updated successfully.",
    privacy_policy_added: "Privacy & policy added successfully.",
    privacy_policy_get_successfully: "Privacy & policy get successfully.",
    privacy_already_exists: "A privacy policy for this type already exists.",

    // TERMS AND CONDITION MESSAGE
    terms_And_condition_not_found: "Terms & condition not found.",
    terms_And_condition_update: "Terms & condition updated successfully.",
    terms_And_condition_added: "Terms & condition added successfully.",
    terms_And_condition_get_successfully: "Terms & condition get successfully.",
    term_condition_already_exists:
        "Terms & condition for this type already exists.",

    review_not_found: "Review not found",
    review_report_cancel: "Review report cancel successfully.",
    review_report: "Review reported successfully",

    //Patient Address
    address_add: "Address added successfully.",
    not_found_add: "Address not found.",
    address_update: "Address updated successfully.",
    address_delete: "Address deleted successfully.",

    info_patientAdd: "Patient info added successfully.",
    info_patientUpdate: "Patient info updated successfully.",

    ticket_created_successfully: "Ticket created successfully.",
    ticket_not_found: "Ticket not found.",
    ticket_is_closed: "This ticket is closed.",
    message_sent_successfully: "Message sent successfully.",
    ticket_closed: "Ticket closed successfully.",

    //patient product review
    already_review: "You already have given review.",
    review_success: "Review given successfully.",

    //patient order
    no_quantity: "The quantity is not there.",
    cart_add: "Items added in cart successfully.",
    no_cart: "Cart not found!",
    no_product_cart: "Product not found in the cart!",
    cart_update: "Item updated in cart successfully.",
    place_order: "Order placed successfully.",
    no_order: "Order not found!",
    cancel_order: "Order cancelled successfully.",

    info_saved_success: "Info saved successfully.",
    push_token_Add: "Pushtoken added successfully.",

    read_notification_success: "Read notification successfully.",
    delete_notification_success: "Deleted notification successfully.",

    admin_fees_type_exists: "This fees type already exists.",
    admin_fees_not_found: "Admin fees not found.",
    admin_fees_addedd: "Admin fees added successfully.",
    admin_fees_updated: "Admin fees updated successfully.",
    get_admin_fees: "Admin fees get successfully.",
    admin_charge_exists: "This charge not exists.",
    subscription_cancel_success: "Subscription cancel successfully.",

    // admin : appointment lateness fees 
    add_fees_sucess: "Appointment lateness fees added successfully.",
    fees_already_exist: "Appointment lateness fees already exist.",
    get_all_fees_success: "Get all appointment lateness fees successfully.",
    fees_not_found: "Appointment lateness fees not found.",
    update_fees_success: "Appointment lateness fees updated successfully.",
    delete_fees_success: "Appointment lateness fees deleted successfully.",
    fees_already_deleted: "Appointment lateness fees already deleted.",
    latness_fees_status_update: "Appointment lateness fees status updated successfully.",

    // doctor consulations charge
    consulationId_required: "Doctor consulation id is required.",
    doctor_consulation_not_found: "Doctor consulation charge not found.",
    invalid_consulation_duration: "Invalid consulation duration.",
    consulation_not_found: "Consulation request not found.",
    consulation_already_exist: "Consulation request already exist.",
    consulation_already_processed: "Consulation request already processed.",
    send_request: "Consulation request send successfully.",
    get_request: "Consulation request get successfully.",
    update_request: (status: string) => `Consulation request ${status} successfully.`,
    insufficient_fees: "Insufficient fees.",

    // patient watch device
    watch_device_not_found: "Watch device not found.",
    watch_device_delete: "Watch device deleted",

    // Dispute-related messages
    dispute_not_found: "Dispute not found.",
    dispute_already_raised: "Dispute already raised for this consultation.",
    dispute_raised_successfully: "Dispute raised successfully.",
    dispute_list_fetched: "Disputes fetched successfully.",
    get_dispute: "Disputes get successfully.",
    dispute_resolved: (status: string) => `Dispute ${status} successfully.`,
    invalid_dispute_action: "Invalid dispute action.",
    dispute_already_resolved: "Dispute has already been resolved.",

    //medication
    medication_name_required: "Medication name is required.",
    medication_description_required: "Medication description is required.",
    medication_shape_icon_required: "Medication shape icon is required.",
    medication_reminder_type_required: "Medication reminder type is required.",
    medication_reminder_times_required: "Medication reminder times is required.",
    medication_frequency_required: "Medication frequency is required.",
    medication_alarm_type_required: "Medication alarm type is required.",
    medication_schedule_required: "Medication schedule is required.",
    medication_reminder_type_invalid: "Invalid reminder type.",
    medication_frequency_invalid: "Invalid frequency.",
    medication_alarm_type_invalid: "Invalid alarm type.",
    medication_schedule_invalid: "Invalid schedule.",
    medication_reminder_times_invalid: "Invalid reminder times.",
    medication_added: "Medication added successfully.",
    medication_not_found: "Medication not found.",
    medication_update: "Medication updated successfully.",
    medication_delete: "Medication deleted successfully.",
    medication_already_deleted: "Medication already deleted.",
    medication_already_exist: "Medication already exists.",
    medication_id_required: "Medication id required.",
    medication_list_fetched: "Medication list fetched successfully.",
    either_continuous_or_numberOfDays_required: "Either continuous or numberOfDays must be provided in duration, but not both.",
    medication_reminder_notification_sent: "Medication reminder notification sent successfully.",
    medication_reminder_notification_error: "Medication reminder notification error.",
    medication_delete_error: "Medication delete error.",
    medication_update_error: "Medication update error.",
    medication_start_date_required: "Medication start date is required.",
    medication_duration_required: "Medication duration is required.",
    medication_only_one_duration_allowed: "Only one of continuous or numberOfDays should be provided in duration.",
    medication_shape_invalid: "Invalid shapeIcon provided.",
    medication_id_invalid: "Invalid medicationId provided.",
    medication_add_error: "Medication add error.",

    qualification_approved: "Qualification approved successfully.",
    qualification_rejected: "Qualification rejected.",

    account_delete: 'Account Deleted Successfully.',
    exist_appointemnt: 'You have an upcoming or on-going appointment,please first cancel it!',
    already_running: 'It is already running appointment!',
    already_completed: 'It is already completed appointment!',
    already_progress: 'An appointment is already in progress. Please complete the ongoing appointment before starting a new one!',
    complete_error: 'Please, First start the appointment to complete!',
    start_error: 'You can only start appointment at a scheduled time or after!',
    free_not_found: 'No free appointment found for this slot type!',
    invalid_slot: 'Invalid slot type.',
    no_charge: 'Consultation charge not set for this slot type.',

    attachments_not_found: "Attachments not found.",
    attachment_fetched: "Attachments fetched successfully.",
    internal_server_error: "Internal server error.",

    // all static messages (admin)
    appointment_cancel_reason_added: "Appointment cancel reason added",
    appointment_edit_cancel_reason: "Update appointment cancel reason",
    appointment_update_cancel_reason_status: "Appointment cancel reason status updated",
    appointment_update_cancel_reason_success: (reason: string) => `The appointment cancel reason "${reason}" was successfully added`,
    appointment_delete_cancel_reason: "Appointment cancel reason deleted",
    appointment_delete_cancel_reason_success: (reason: string) => `The Appointment cancel reason "${reason}" has been successfully deleted`,
    
    appointment_Lateness_fees_failed: "Failed to create appointment lateness fees",
    appointment_Lateness_fees_failed_list: "Failed to fetch appointment lateness fees list",
    appointment_Lateness_fees_failed_update: "Failed to update lateness fees",
    appointment_update_Lateness_fees: "Appointment lateness fees status updated",
    appointment_Lateness_fees_failed_delete: "Failed to delete lateness fees",
    
    appointment_setting_add_appointment_setting: "Appointment setting added",
    appointment_setting_add_appointment_setting_success: (name: string) => `The appointment setting "${name}" was successfully added`,
    appointment_setting_update_appointment_setting: "Update appointment setting",
    appointment_setting_delete_appointment_setting: "Appointment setting deleted",
    appointment_setting_update_success: (name: string) => `The Appointment setting "${name}" has been successfully deleted`,

    add_category: "Doctor category added",
    add_category_success: (catName: string) => `The doctor category "${catName}" was successfully added`,
    update_category: "Update doctor category",
    update_category_status: "Doctor category status updated",
    delete_category: "Doctor category deleted",
    delete_category_success: (catName: string) => `The doctor category "${catName}" has been successfully deleted`,

    update_device: "Update device",

    doctor_update_status: "Update doctor status",

    add_update_terms_condition: "Terms & Condition content changed.",
    end_user_license_agreement_added: "End user license agreement added",
    end_user_license_agreement_success: "End user license agreement content was successfully added",

    order_cancel_reason_added: "Order cancel reason added",
    order_cancel_reason_success: (reason: string) => `The order cancel reason "${reason}" was successfully added`,
    order_cancel_reason_update: "Update order cancel reason",
    order_cancel_reason_status_update: "Order cancel reason status updated",
    order_cancel_reason_delete: "Order cancel reason deleted",
    order_cancel_reason_delete_success: (reason: string) => `The Order cancel reason "${reason}" has been successfully deleted`,

    order_coupon_discount_added: "Coupon discount added",
    order_coupon_discount_success: "The coupon discount was successfully added",
    order_coupon_discount_delete: "Coupon discount deleted",
    order_coupon_discount_delete_success: "The coupon discount has been successfully deleted",
    order_coupon_discount_update: "The coupon discount was successfully updated",
    order_coupon_setting_added: "Coupon setting added",
    order_coupon_setting_success: "The coupon setting was successfully added",

    package_edit_update: "Update package",
    package_update_status: "Update package status",
    package_deleted: "Package deleted",
    package_delete_success: (name: string) => `The package "${name}" has been successfully deleted`,

    patient_update_status: "Update patient status",
    
    permission_add: "Permission added",
    permission_success: (permissionName: string) => `The permission "${permissionName}" was successfully added`,
    permission_edit: "Update permission",
    permission_deleted: "Permission deleted",
    permission_delete_success: (permissionName: string) => `The Permission "${permissionName}" has been successfully deleted`,

    privacy_policy_updated: "Privacy policy content changed.",
    privacy_policy_updated_added: "Privacy policy added",
    privacy_policy_updated_add: "The privacy policy content was successfully added",

    product_add: "Product added",
    product_add_success: (name: string) => `The product "${name}" was successfully added`,
    product_updated: "Update product",
    product_updated_status: "Update product status",
    product_deleted: "Product deleted",
    product_deleted_success: (name: string) => `The product "${name}" has been successfully deleted`,
    product_stock_add: "Product details added",
    product_stock_add_success: "The product details was successfully added",
    product_stock_update: "Update product details",
    product_stock_delete: "Product details deleted",
    product_stock_delete_success: "The product details has been successfully deleted",
    product_review_report: "Product review reported",
    product_review_report_success: "The product review has been successfully reported",

    doctor_qualification_added: "Doctor qualification added",
    doctor_qualification_success: (name: string) => `The doctor qualification "${name}" was successfully added`,
    doctor_qualification_updated: "Update doctor qualification",
    doctor_qualification_updated_status: "Doctor qualification status updated",
    doctor_qualification_deleted: "Doctor qualification deleted",
    doctor_qualification_deleted_success: (name: string) => `The doctor qualification "${name}" has been successfully deleted`,

    reseller_add: "Reseller added",
    reseller_add_success: (firstName: string, lastName: string) => `The reseller "${firstName} ${lastName}" was successfully added`,
    reseller_updated: "Update reseller",
    reseller_updated_status: "Update reseller status",
    reseller_deleted: "Reseller deleted",
    reseller_deleted_success: (firstName: string, lastName: string) => `The reseller "${firstName} ${lastName}" has been successfully deleted`,

    role_add: "Role added",
    role_add_success: (roleName: string) => `The role "${roleName}" was successfully added`,
    role_updated: "Update role",
    role_updated_status: "Update role status",
    role_deleted: "Role deleted",
    role_deleted_success: (roleName: string) => `The role "${roleName}" has been successfully deleted`,

    slider_add: "Slider added",
    slider_add_success: (title: string) => `The slider "${title}" was successfully added`,
    slider_updated: "Update slider",
    slider_updated_status: "Update slider status",
    slider_deleted: "Slider deleted",
    slider_deleted_success: (title: string) => `The slider "${title}" has been successfully deleted`,

    sub_admin_add: "Sub admin added",
    sub_admin_add_success: (name: string) => `The sub admin "${name}" was successfully added`,
    sub_admin_updated: "Update sub admin",
    sub_admin_updated_status: "Update sub admin status",
    sub_admin_deleted: "Sub admin deleted",
    sub_admin_deleted_success: (name: string) => `The sub admin "${name}" has been successfully deleted`,

    terms_condition_updated: "Terms & Condition content changed.",
    terms_condition_updated_added: "Terms & Condition added",
    terms_condition_updated_add: "The terms & condition content was successfully added",

    // all static messages (doctor)
    doctor_ping: 'Doctor Auth pong..',
    appointment_change_status: "Please, First start the appointment to complete!",
    appointment_advice_add: 'Medical Info added successfully',
    appointment_patient_edit: "Medical Info updated successfully",
    appointment_patient_delete: "Medical Info deleted successfully",

    notification_delete: "Notification Deleted Successfully",

    package_apply_coupon_error: "Package not found!",
    package_coupon_code_not_exist: "Coupon code not exist!",
    package_coupon_code_expired: "Coupon code is expired!",
    package_coupon_code_already_used: "Coupon code already used!",
    package_purchase_success: "Package purchased successfully!",
    package_cancel_success: "Package cancelled successfully!",
    package_payment_user_wallet_error: "Something went wrong! Please try again.",

    profile_add_fund_to_wallet: "Deposit added successfully.",
    profile_update_doctor_availability_error: "There are appointments, please cancel or reschedule for change availability",
    profile_update_doctor_availability_success: "You can update setting",

    create_holiday_error: "Invalid or missing timezone.",
    create_holiday_server_error: "Internal server error.",

    // all static messages (patient)
    appointment_ping: "Patient Auth pong..",
    appointment_payment_error: "Invalid appointment ID",
    appointment_payment_doctor_error: "Doctor not found",
    cancel_appointment_error: "No appointment found!",
    cancel_appointment_already_cancelled: "This appointment is already cancelled!",
    give_appointment_review_rating: "You already have given rating!",

    device_record_delete: "Record deleted successfully",
    get_health_internal_error: "Internal server error.",

    place_order_error_coupon: "Invalid or already redeemed coupon code",
    remove_item_from_card_coupon_expired: "Coupon is expired!",
    cancel_order_error: "It is already cancelled order!",
    
    profile_add_fund_to_wallet_success: "Deposit added successfully.",

    doctor_availability_error: "Doctor slot not found!",




    // all static messages (common)
    payment_checkout_order_error: "No order found!",
    payment_checkout_package_error: "Package not found!",
    payment_checkout_installment_error: "Your Installment was finished!",
    payment_checkout_error: "Something went wrong! Please try again.",
    payment_checkout_initiate_error: 'Failed to initiate payment checkout',
    
    payment_status_appointment_error: "No appointment found!",
    payment_status_success: "Payment completed successfully!",
    payment_status_order_error: "No order found!",
    payment_status_failed_error: "Payment failed!",
    payment_status_initiate_error: 'Failed to initiate payment checkout',

    subscription_invoice_package_error: "Invalid package ID",
    subscription_invoice_subscription_error: "Subscription not found",
    invoice_error: "Internal Server Error",
    appointment_invoice_appointment_error: "Appointment ID is required",
    appointment_invoice_appointment_found: "Appointment not found",
    transaction_invoice_transaction_found: "transaction not found",

    // all static messages(Guest)
    GuardType_created: "GuardType created",
    GuardType_read_all: "GuardType read all",
    GuardType_single_read: "GuardType single read",
    GuardType_updated: "GuardType updated",
    GuardType_deleted: "GuardType deleted",
    GuardType_not_found: "GuardType not found",
    GuardType_already_exists: "GuardType already exists",
    GuardType_invalid: "Invalid GuardType",
    GuardType_server_error: "Server Error",
    GuardType_fetched: "GuardType fetched",
    GuardType_already_deleted: "GuardType already deleted",
    Guard_created: "Guard created successfully",
    Guard_server_error: "Internal Server Error",
    User_already_exists: "User already exists",
    Guard_not_found: "Guard not found",
    Guard_found: "Guard found",
    Guard_updated: "Guard updated successfully",
    Guard_deleted: "Guard deleted successfully",

    //all static messages(company)
    Company_created: "Company created",
    Company_read_all: "Company read all",
    Company_single_read: "Company single read",
    Company_updated: "Company updated",
    Company_deleted: "Company deleted",
    Company_not_found: "Company not found",
    Company_already_exists: "Company already exists",
    Company_invalid: "Invalid Company",
    Company_server_error: "Server Error",
    Company_fetched: "Company fetched",
    General_settings_updated: "General settings updated successfully",
    Company_settings_fetched: "Company settings fetched successfully",
    Company_already_deleted: "Company already deleted",
    Company_settings_updated: "Company settings updated successfully",
    Timezones_retrieved: "Timezones retrieved successfully",
    Time_formats_retrieved: "Time formats retrieved successfully",
    Date_formats_retrieved: "Date formats retrieved successfully",
};