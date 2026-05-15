import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';

class GuardDetailsView extends StatelessWidget {
  final GuardResponseData? guardDetails;

  const GuardDetailsView({super.key, this.guardDetails});

  @override
  Widget build(BuildContext context) {
    final guard = guardDetails?.guard;
    final guardDocuments = guardDetails?.guardDocuments;
    final address = guardDetails?.address;
    final guardType = guardDetails?.guardType;
    final filePathList = guardDetails?.guardDocuments?.map((e) => e.fileUrl).toList();
    final localizations = context.localizations;
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();

    return Scaffold(
      appBar: CustomAppBar(title: localizations.guardDetails),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: PaddingValue.large.copyWith(bottom: context.bottomPadding + Spacing.large),
          child: Column(
            children: [
              Center(
                child: ClipOval(
                  child: (guardDetails?.profileImage != null && guardDetails!.profileImage.toString().isNotEmpty)
                      ? NetworkImageBuilder(
                          imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${guardDetails!.profileImage}',
                          height: 96,
                          width: 96,
                          fit: BoxFit.cover,
                          placeholderBuilder: (context) => const UserAvatar(),
                        )
                      : Container(
                          height: 96,
                          width: 96,
                          color: Theme.of(context).colorScheme.primary,
                          alignment: Alignment.center,
                          child: Text(
                            (guardDetails?.name ?? 'G').toDefaultProfile(),
                            style: Theme.of(
                              context,
                            ).textTheme.headlineMedium?.copyWith(color: Theme.of(context).colorScheme.onPrimary),
                          ),
                        ),
                ),
              ),
              const Gap(Spacing.xLarge),
              // Section: Personal Details
              Container(
                decoration: BoxDecoration(
                  border: Border.all(color: context.colorScheme.outline.applyOpacity(0.1)),
                  borderRadius: ShapeBorderRadius.small,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _sectionHeader(context, localizations.personalDetails),
                    DetailsWidget(title: '${localizations.fullName}:', subTitle: guardDetails?.name ?? '-'),
                    DetailsWidget(title: '${localizations.email}:', subTitle: guardDetails?.email ?? '-'),
                    DetailsWidget(title: '${localizations.phoneNumber}:', subTitle: guardDetails?.mobile ?? '-'),
                    DetailsWidget(title: '${localizations.gender}:', subTitle: guard?.gender ?? '-'),
                    DetailsWidget(
                      title: '${localizations.dateOfBirth}:',
                      subTitle: guard?.dateOfBirth?.dateFormat('MMMM dd, yyyy') ?? '-',
                    ),
                    DetailsWidget(title: '${localizations.height}:', subTitle: guard?.height ?? '-'),
                    DetailsWidget(title: '${localizations.weight}:', subTitle: guard?.weight ?? '-'),
                  ],
                ),
              ),

              const Gap(Spacing.xLarge),

              // Section: Address
              if (address != null)
                Container(
                  decoration: BoxDecoration(
                    border: Border.all(color: context.colorScheme.outline.applyOpacity(0.1)),
                    borderRadius: ShapeBorderRadius.small,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _sectionHeader(context, localizations.addressDetails),
                      DetailsWidget(title: '${localizations.fullAddress}:', subTitle: address.fullAddress ?? '-'),
                      DetailsWidget(title: '${localizations.street}:', subTitle: address.street ?? '-'),
                      DetailsWidget(title: '${localizations.city}:', subTitle: address.city ?? '-'),
                      DetailsWidget(title: '${localizations.state}:', subTitle: address.state ?? '-'),
                      DetailsWidget(title: '${localizations.country}:', subTitle: address.country ?? '-'),
                      DetailsWidget(title: '${localizations.zipCode}:', subTitle: address.zipCode ?? '-'),
                    ],
                  ),
                ),

              const Gap(Spacing.xLarge),

              // Section: Account Details
              Container(
                decoration: BoxDecoration(
                  border: Border.all(color: context.colorScheme.outline.applyOpacity(0.1)),
                  borderRadius: ShapeBorderRadius.small,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _sectionHeader(context, localizations.accountDetails),
                    DetailsWidget(
                      title: '${localizations.joinDate}:',
                      subTitle: guard?.joinDate?.convertUtcToZone(timezone, 'MMMM dd, yyyy') ?? '-',
                    ),
                    DetailsWidget(
                      title: '${localizations.createdAt}:',
                      subTitle: guardDetails?.createdAt?.convertUtcToZone(timezone, 'MMMM dd, yyyy') ?? '-',
                    ),
                    DetailsWidget(
                      title: '${localizations.accountStatus}:',
                      subTitle: guardDetails?.isActive == 1 ? localizations.active : localizations.inactive,
                    ),
                    DetailsWidget(title: '${localizations.guardType}:', subTitle: guardType?.title ?? '-'),
                  ],
                ),
              ),

              const Gap(Spacing.xLarge),

              // Section: Notes
              if (guard?.notes?.isNotEmpty == true)
                Container(
                  width: double.infinity,
                  decoration: BoxDecoration(
                    border: Border.all(color: context.colorScheme.outline.applyOpacity(0.1)),
                    borderRadius: ShapeBorderRadius.small,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _sectionHeader(context, localizations.notes),
                      Padding(
                        padding: const EdgeInsets.all(Spacing.medium),
                        child: Text(guard!.notes!, style: context.textTheme.bodyMedium),
                      ),
                    ],
                  ),
                ),
              const Gap(Spacing.xLarge),
              if (guardDocuments?.isNotEmpty ?? false)
                Container(
                  width: double.infinity,
                  decoration: BoxDecoration(
                    border: Border.all(color: context.colorScheme.outline.applyOpacity(0.1)),
                    borderRadius: ShapeBorderRadius.small,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _sectionHeader(context, localizations.documents),
                      Padding(
                        padding: const EdgeInsets.all(Spacing.medium),
                        child: BuildFileGrid(
                          onDocumentTap: (filePath) {
                            context.push('${context.currentPath}/document-view', extra: filePath);
                          },
                          showRemoveImageButton: false,
                          showUploadFileButton: false,
                          onRemoveFile: (index) {},
                          selectImageList: filePathList as List<dynamic>,
                          onAddMoreDocuments: () {},
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _sectionHeader(BuildContext context, String title) {
    return Padding(
      padding: const EdgeInsetsDirectional.only(
        start: Spacing.medium,
        end: Spacing.medium,
        top: Spacing.small,
        bottom: Spacing.small,
      ),
      child: Text(title, style: context.textTheme.labelLarge),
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
              Expanded(child: Text(subTitle)),
            ],
          ),
        ),
      ],
    );
  }
}
