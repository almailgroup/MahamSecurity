import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_alert_dialog.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/permission_delegate.dart';

Widget addBtn(BuildContext context) {
  return GestureDetector(
    onTap: () {
      context.push('/main_view/home_view/profile_view/edit_profile/add_mobile_email');
      // cubit.addMobileOREmail(addButtonType: addButtonType);
    },
    child: Container(
      height: 28,
      width: 60,
      decoration: BoxDecoration(color: context.colorScheme.primary, borderRadius: ShapeBorderRadius.small),
      alignment: Alignment.center,
      child: Text('Add', style: context.theme.textTheme.bodySmall?.copyWith(color: context.colorScheme.onPrimary)),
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
  late final TextEditingController _mobileController;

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
    _firstNameController = TextEditingController(text: 'Devang');
    _lastNameController = TextEditingController(text: 'Sabalpara');
    _emailController = TextEditingController(text: 'devang@gmail.com');
    _mobileController = TextEditingController();
    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return Column(
      children: [
        CommonTextField(
          controller: _firstNameController,
          inputFieldLabel: l10n.firstName,
          hintText: l10n.pleaseEnterFirstName,
          textInputAction: TextInputAction.next,
          inputFormatters: [LengthLimitingTextInputFormatter(20)],
        ),
        const Gap(Spacing.medium),
        CommonTextField(
          controller: _lastNameController,
          inputFieldLabel: l10n.lastName,
          hintText: l10n.pleaseEnterLastName,
          textInputAction: TextInputAction.next,
          inputFormatters: [LengthLimitingTextInputFormatter(20)],
        ),
        const Gap(Spacing.medium),
        CommonTextField(
          controller: _emailController,
          inputFieldLabel: l10n.emailAddress,
          hintText: l10n.pleaseEnterEmailAddress,
          contentPadding: const EdgeInsets.symmetric(vertical: Spacing.medium, horizontal: Spacing.normal),
          readOnly: true,
          keyboardType: TextInputType.emailAddress,
          textInputAction: TextInputAction.next,
        ),
        const Gap(Spacing.medium),
        CommonTextField(
          controller: _mobileController,
          inputFieldLabel: l10n.mobileNumber,
          hintText: l10n.pleaseEnterMobileNumber,
          contentPadding: const EdgeInsets.symmetric(vertical: Spacing.medium, horizontal: Spacing.normal),
          readOnly: true,
          keyboardType: TextInputType.emailAddress,
          textInputAction: TextInputAction.next,
          suffixIcon: _mobileController.text.isEmpty ? addBtn(context) : const SizedBox.shrink(),
        ),
      ],
    );
  }
}
