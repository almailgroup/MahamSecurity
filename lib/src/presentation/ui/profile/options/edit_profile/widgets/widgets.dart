import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/permission_delegate.dart';

Widget addBtn(BuildContext context) {
  final l10n = context.localizations;
  return GestureDetector(
    onTap: () => context.push('${context.currentPath}/add-mobile-email'),
    child: Container(
      height: 28,
      width: 60,
      decoration: BoxDecoration(color: context.colorScheme.primary, borderRadius: ShapeBorderRadius.small),
      alignment: Alignment.center,
      child: Text(l10n.add, style: context.theme.textTheme.bodySmall?.copyWith(color: context.colorScheme.onPrimary)),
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
  final l10n = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CommonAlertDialog(
        title: l10n.editProfilePicture,
        customContent: Padding(
          padding: const EdgeInsetsDirectional.only(top: Spacing.medium),
          child: IntrinsicHeight(
            child: Row(
              children: [
                Expanded(
                  child: CommonPickImageContain(onTap: onTapCamera, icon: SvgIcons.icnCamera, title: l10n.camera),
                ),
                const VerticalDivider(),
                Expanded(
                  child: CommonPickImageContain(onTap: onTapGallery, icon: SvgIcons.icnGallery, title: l10n.gallery),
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

class UserDetailsView extends StatelessWidget {
  const UserDetailsView({super.key});

  @override
  Widget build(BuildContext context) {
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final preferenceLanguage = Language.values.firstWhere(
      (element) => element.languageCode == userData?.language,
      orElse: () => Language.english,
    );
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final l10n = context.localizations;
    return Column(
      children: [
        Container(
          decoration: BoxDecoration(
            border: Border.all(color: context.colorScheme.outline.applyOpacity(0.1)),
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
                child: Text(l10n.personalDetails, style: context.textTheme.labelLarge),
              ),

              DetailsWidget(title: '${l10n.fullName}:', subTitle: userData?.name ?? '-'),
              if (userType == UserType.guard) ...[
                DetailsWidget(
                  title: '${l10n.dateOfBirth}:',
                  subTitle: DateTime.parse(
                    userData?.guardDetails?.dateOfBirth ?? '',
                  ).convertUtcToZone(timezone, 'MMMM dd, yyyy'),
                ),

                DetailsWidget(title: '${l10n.gender}:', subTitle: userData?.guardDetails?.gender ?? '-'),
              ],
              if (userType == UserType.guard) ...[
                DetailsWidget(title: '${l10n.address}:', subTitle: userData?.address?.fullAddress ?? '-'),
              ],
              DetailsWidget(title: '${l10n.phoneNumber}:', subTitle: userData?.mobile ?? '-'),
              DetailsWidget(title: '${l10n.email}:', subTitle: userData?.email ?? '-'),
            ],
          ),
        ),
        const Gap(Spacing.xLarge),
        Container(
          decoration: BoxDecoration(
            border: Border.all(color: context.colorScheme.outline.applyOpacity(0.1)),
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
                child: Text(l10n.accountDetails, style: context.textTheme.labelLarge),
              ),

              DetailsWidget(title: '${l10n.displayName}:', subTitle: userData?.name ?? '-'),
              if (userType == UserType.guard) ...[
                DetailsWidget(
                  title: '${l10n.joinDate}:',
                  subTitle: DateTime.parse(
                    userData?.guardDetails?.joinDate ?? '',
                  ).convertUtcToZone(timezone, 'MMMM dd, yyyy'),
                ),
              ],
              DetailsWidget(title: '${l10n.userRole}:', subTitle: userType?.name ?? '-'),
              DetailsWidget(title: '${l10n.accountVerification}:', isVerified: true),
              DetailsWidget(title: '${l10n.languagePreference}:', subTitle: preferenceLanguage.name),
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
    final l10n = context.localizations;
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
                  child: UserTypeButtonView(buttonColor: StatusColor.of(context).success, text: l10n.verified),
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
