import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/logic/edit_profile_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/logic/edit_profile_state.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/permission_delegate.dart';

Widget addBtn(BuildContext context) {
  return GestureDetector(
    onTap: () => context.push('${context.currentPath}/add-mobile-email'),
    child: Container(
      height: 28,
      width: 60,
      decoration: BoxDecoration(color: context.colorScheme.primary, borderRadius: ShapeBorderRadius.small),
      alignment: Alignment.center,
      child: Text(
        AppLocalizations.of(context).add,
        style: context.theme.textTheme.bodySmall?.copyWith(color: context.colorScheme.onPrimary),
      ),
    ),
  );
}

class CommonPickImageContain extends StatelessWidget {
  final void Function() onTap;
  final String icon;
  final String title;

  const CommonPickImageContain({super.key, required this.onTap, required this.icon, required this.title});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Column(
        children: [
          Container(
            padding: PaddingValue.medium,
            decoration: BoxDecoration(shape: BoxShape.circle, color: context.colorScheme.primary.applyOpacity(0.1)),
            child: SvgImageFromAsset(icon, height: 30, color: context.colorScheme.primary),
          ),
          const Gap(Spacing.xSmall),
          Text(title),
        ],
      ),
    );
  }
}

Future<void> onPickPhotos(
  BuildContext context, {
  required VoidCallback onTapCamera,
  required VoidCallback onTapGallery,
}) async {
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CommonAlertDialog(
        title: AppLocalizations.of(context).editProfilePicture,
        customContent: Padding(
          padding: const EdgeInsetsDirectional.only(top: Spacing.medium),
          child: IntrinsicHeight(
            child: Row(
              children: [
                Expanded(
                  child: CommonPickImageContain(
                    onTap: onTapCamera,
                    icon: SvgIcons.icnCamera,
                    title: AppLocalizations.of(context).camera,
                  ),
                ),
                const VerticalDivider(),
                Expanded(
                  child: CommonPickImageContain(
                    onTap: onTapGallery,
                    icon: SvgIcons.icnGallery,
                    title: AppLocalizations.of(context).gallery,
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    },
  );
}

Future<void> storagePermission(BuildContext context, VoidCallback onTap) async {
  final permissionDelegate = StoragePermissionDelegate(context);
  bool hasPermission = await permissionDelegate.hasPermission;
  if (!hasPermission) {
    permissionDelegate.showPermissionDeniedAlert();
    return;
  }
  onTap.call();
}

Future<void> cameraPermission(BuildContext context, VoidCallback onTap) async {
  final permissionDelegate = CameraPermissionDelegate(context);
  bool hasPermission = await permissionDelegate.hasPermission;
  if (!hasPermission) {
    permissionDelegate.showPermissionDeniedAlert();
    return;
  }
  onTap.call();
}

class EditProfileFrom extends StatefulWidget {
  const EditProfileFrom({super.key});

  @override
  State<EditProfileFrom> createState() => _EditProfileFromState();
}

class _EditProfileFromState extends State<EditProfileFrom> {
  late final TextEditingController _firstNameController;
  late final TextEditingController _lastNameController;
  late final TextEditingController _emailController;
  late final MobileNumberController _mobileController;

  @override
  void dispose() {
    _firstNameController.dispose();
    _lastNameController.dispose();
    _emailController.dispose();
    _mobileController.dispose();
    super.dispose();
  }

  @override
  void initState() {
    final state = context.read<EditProfileCubit>().state;
    _firstNameController = TextEditingController(text: state.firstName.value);
    _lastNameController = TextEditingController(text: state.lastName.value);
    _emailController = TextEditingController(text: state.emailInput.value);
    _mobileController = MobileNumberController(text: state.mobileInput.value);
    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    // final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    //
    // _firstNameController = TextEditingController(text: userData?.name ?? '');
    // _lastNameController = TextEditingController(text: userData?.name ?? '');
    // _emailController = TextEditingController(text: userData?.email ?? '');
    // _mobileController = TextEditingController(text: userData?.mobile ?? '');
    return Column(
      children: [
        InputFieldDecoration(
          labelText: l10n.firstName,
          child: BlocSelector<EditProfileCubit, EditProfileState, UserNameInput>(
            selector: (state) => state.firstName,
            builder: (context, firstName) {
              return CommonTextField(
                controller: _firstNameController,
                hintText: l10n.pleaseEnterFirstName,
                textInputAction: TextInputAction.next,
                inputFormatters: [LengthLimitingTextInputFormatter(20)],
                errorText: firstName.displayError?.getErrorMessage(context),
                onChanged: (value) => context.read<EditProfileCubit>().onFirstNameChanged(value),
              );
            },
          ),
        ),
        const Gap(Spacing.medium),
        InputFieldDecoration(
          labelText: l10n.lastName,
          child: BlocSelector<EditProfileCubit, EditProfileState, UserNameInput>(
            selector: (state) => state.lastName,
            builder: (context, lastName) {
              return CommonTextField(
                controller: _lastNameController,
                hintText: l10n.pleaseEnterLastName,
                textInputAction: TextInputAction.next,
                inputFormatters: [LengthLimitingTextInputFormatter(20)],
                errorText: lastName.displayError?.getErrorMessage(context),
                onChanged: (value) => context.read<EditProfileCubit>().onLastNameChanged(value),
              );
            },
          ),
        ),
        const Gap(Spacing.medium),
        InputFieldDecoration(
          labelText: l10n.emailAddress,
          child: BlocSelector<EditProfileCubit, EditProfileState, EmailAddressInput>(
            selector: (state) => state.emailInput,
            builder: (context, emailInput) {
              return CommonTextField(
                controller: _emailController,
                hintText: l10n.pleaseEnterEmailAddress,
                contentPadding: const EdgeInsets.symmetric(vertical: Spacing.medium, horizontal: Spacing.normal),
                readOnly: true,
                keyboardType: TextInputType.emailAddress,
                textInputAction: TextInputAction.next,
                errorText: emailInput.displayError?.getErrorMessage(context),
                onChanged: (value) => context.read<EditProfileCubit>().onEmailChanged(value),
              );
            },
          ),
        ),
        const Gap(Spacing.medium),
        InputFieldDecoration(
          labelText: l10n.mobileNumber,
          child: BlocSelector<EditProfileCubit, EditProfileState, MobileInput>(
            selector: (state) => state.mobileInput,
            builder: (context, mobileInput) {
              return MobileNumberField(
                controller: _mobileController,
                hintText: l10n.pleaseEnterMobileNumber,
                contentPadding: const EdgeInsets.symmetric(vertical: Spacing.medium, horizontal: Spacing.normal),
                readOnly: true,
                keyboardType: TextInputType.emailAddress,
                textInputAction: TextInputAction.next,
                suffixIcon: _mobileController.controller.text.isEmpty ? addBtn(context) : const SizedBox.shrink(),
                errorText: mobileInput.displayError?.getErrorMessage(context),
                onChanged:
                    (value) =>
                        context.read<EditProfileCubit>().onMobileChanged(value, _mobileController.country.phoneDetail),
              );
            },
          ),
        ),
      ],
    );
  }
}

class UserDetailsView extends StatelessWidget {
  const UserDetailsView({super.key});

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final preferenceLanguage = Language.values.firstWhere(
      (element) => element.languageCode == userData?.language,
      orElse: () => Language.english,
    );
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    return Column(
      children: [
        Container(
          decoration: BoxDecoration(
            border: Border.all(color: AppColors.dividerColor),
            borderRadius: ShapeBorderRadius.small,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: const EdgeInsetsDirectional.only(
                  start: Spacing.medium,
                  end: Spacing.medium,
                  top: Spacing.small,
                  bottom: Spacing.small,
                ),
                child: Text(AppLocalizations.of(context).personalDetails, style: context.textTheme.labelLarge),
              ),

              DetailsWidget(title: '${AppLocalizations.of(context).fullName}:', subTitle: userData?.name ?? '-'),
              if (userType == UserType.guard) ...[
                DetailsWidget(
                  title: '${AppLocalizations.of(context).dateOfBirth}:',
                  subTitle: DateTime.parse(userData?.guardDetails?.dateOfBirth ?? '').toLocalString('MMMM dd, yyyy'),
                ),

                DetailsWidget(
                  title: '${AppLocalizations.of(context).gender}:',
                  subTitle: userData?.guardDetails?.gender ?? '-',
                ),
              ],

              /*if (userType == UserType.company ||  {UserType.supervisor}.contains(userType)) ...[
                DetailsWidget(
                  title: '${AppLocalizations.of(context).dateOfBirth}:',
                  subTitle: (userData?.dateOfBirth ?? '-').toString(),
                ),
                DetailsWidget(title: '${AppLocalizations.of(context).gender}:', subTitle: userData?.gender ?? '-'),
              ],*/
              if (userType == UserType.guard) ...[
                DetailsWidget(
                  title: '${AppLocalizations.of(context).address}:',
                  subTitle: userData?.address?.fullAddress ?? '-',
                ),
              ],
              DetailsWidget(title: '${AppLocalizations.of(context).phoneNumber}:', subTitle: userData?.mobile ?? '-'),
              DetailsWidget(title: '${AppLocalizations.of(context).email}:', subTitle: userData?.email ?? '-'),
            ],
          ),
        ),
        const Gap(Spacing.xLarge),
        Container(
          decoration: BoxDecoration(
            border: Border.all(color: AppColors.dividerColor),
            borderRadius: ShapeBorderRadius.small,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: const EdgeInsetsDirectional.only(
                  start: Spacing.medium,
                  end: Spacing.medium,
                  top: Spacing.small,
                  bottom: Spacing.small,
                ),
                child: Text(AppLocalizations.of(context).accountDetails, style: context.textTheme.labelLarge),
              ),

              DetailsWidget(title: '${AppLocalizations.of(context).displayName}:', subTitle: userData?.name ?? '-'),
              if (userType == UserType.guard) ...[
                DetailsWidget(
                  title: '${AppLocalizations.of(context).joinDate}:',
                  subTitle: DateTime.parse(userData?.guardDetails?.joinDate ?? '').toLocalString('MMMM dd, yyyy'),
                ),
              ],
              /*if (userType == UserType.company ||  {UserType.supervisor}.contains(userType)) ...[
                DetailsWidget(
                  title: '${AppLocalizations.of(context).joinDate}:',
                  subTitle: (userData?.joinDate ?? '-').toString(),
                ),
              ],

              DetailsWidget(
                title: '${AppLocalizations.of(context).lastLogin}:',
                subTitle: userData?.lastLogin?.toLocalString('MMMM dd, yyyy') ?? '-',
              ),*/
              DetailsWidget(title: '${AppLocalizations.of(context).userRole}:', subTitle: userType?.name ?? '-'),
              DetailsWidget(title: '${AppLocalizations.of(context).accountVerification}:', isVerified: true),
              DetailsWidget(
                title: '${AppLocalizations.of(context).languagePreference}:',
                subTitle: preferenceLanguage.name,
              ),
            ],
          ),
        ),
        const Gap(Spacing.large),
      ],
    );
  }
}

class DetailsWidget extends StatelessWidget {
  final String title;
  final String subTitle;
  final bool isVerified;

  const DetailsWidget({super.key, required this.title, this.subTitle = '', this.isVerified = false});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        const CommonDivider(paddingSize: Spacing.none),
        Padding(
          padding: const EdgeInsetsDirectional.only(
            start: Spacing.medium,
            end: Spacing.medium,
            top: Spacing.small,
            bottom: Spacing.small,
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.start,
            children: [
              Expanded(
                child: Text(
                  title,
                  style: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.outline.applyOpacity(0.5)),
                ),
              ),
              if (isVerified) ...[
                Flexible(
                  child: UserTypeButtonView(
                    buttonColor: StatusColor.of(context).success,
                    text: AppLocalizations.of(context).verified,
                  ),
                ),
              ] else ...[
                Expanded(child: Text(subTitle)),
              ],
            ],
          ),
        ),
      ],
    );
  }
}

class UserTypeButtonView extends StatelessWidget {
  final Color buttonColor;
  final String text;

  const UserTypeButtonView({super.key, required this.buttonColor, required this.text});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsetsDirectional.symmetric(horizontal: Spacing.xSmall),
      decoration: BoxDecoration(
        borderRadius: ShapeBorderRadius.xSmall,
        border: Border.all(color: buttonColor.applyOpacity(0.4)),
        color: buttonColor.applyOpacity(0.1),
      ),
      child: Text(text, style: context.textTheme.bodySmall?.copyWith(color: buttonColor)),
    );
  }
}
