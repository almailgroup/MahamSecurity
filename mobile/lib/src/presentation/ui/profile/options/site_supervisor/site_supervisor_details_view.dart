import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/site_supervisor_repository.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/site_supervisor/logic/site_supervisor_details_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/site_supervisor/logic/site_supervisor_form.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

class SiteSupervisorDetailsScreen extends StatelessWidget {
  const SiteSupervisorDetailsScreen({super.key, required this.siteSupervisorId});

  final String siteSupervisorId;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => SiteSupervisorDetailsCubit(
        gateway: RepositoryProvider.of<SiteSupervisorRepository>(context),
        siteSupervisorId: siteSupervisorId,
      )..load(),
      child: const _SiteSupervisorDetailsView(),
    );
  }
}

class _SiteSupervisorDetailsView extends StatelessWidget {
  const _SiteSupervisorDetailsView();

  String? _formatCompanyDate(String? value, String timezone) {
    final companyDate = formatSiteSupervisorCompanyDate(value, timezone);
    if (companyDate.isEmpty) return null;
    final parsed = DateTime.tryParse(companyDate);
    if (parsed == null) return companyDate;
    return DateFormat('dd MMM yyyy').format(parsed);
  }

  String? _formatDate(dynamic date) {
    if (date == null) return null;
    if (date is DateTime) {
      return DateFormat('dd MMM yyyy').format(date);
    }
    if (date is String) {
      if (date.trim().isEmpty) return null;
      final parsed = DateTime.tryParse(date);
      if (parsed != null) {
        return DateFormat('dd MMM yyyy').format(parsed);
      }
      return date;
    }
    return null;
  }

  String? _formatGender(AppLocalizations l10n, String? gender) {
    return switch (gender) {
      'male' => l10n.male,
      'female' => l10n.female,
      'other' => l10n.other,
      _ => (gender == null || gender.trim().isEmpty)
          ? null
          : gender.trim()[0].toUpperCase() + gender.trim().substring(1).toLowerCase(),
    };
  }

  String? _formatWeekOffDays(BuildContext context, List<int> weekOffDays, {bool short = false}) {
    if (weekOffDays.isEmpty) return null;
    final locale = Localizations.localeOf(context).toString();
    final formatter = short ? DateFormat.E(locale) : DateFormat.EEEE(locale);
    return weekOffDays.map((day) {
      final normalizedIndex = (day == 7 || day == 0) ? 0 : day;
      final refDate = DateTime(2026, 1, 4 + normalizedIndex);
      return formatter.format(refDate);
    }).join(', ');
  }

  String? _siteNames(SiteSupervisorDetails details) {
    final names = details.sites.map((site) => site.name?.trim() ?? '').where((name) => name.isNotEmpty).toList();
    if (names.isEmpty) return null;
    return names.join(', ');
  }

  String _experienceValue(String? experience) {
    final text = experience?.trim() ?? '';
    if (text.isEmpty) return '-';
    final numeric = double.tryParse(text);
    if (numeric == null) return text;
    final years = numeric == numeric.roundToDouble() ? numeric.toInt().toString() : text;
    return '$years Yrs';
  }

  String? _locationText(SiteSupervisorDetails details) {
    if ((details.presentCity ?? '').trim().isNotEmpty) {
      return '${details.presentCity}, ${details.presentCountry ?? ''}'.trim();
    }
    if ((details.permanentCity ?? '').trim().isNotEmpty) {
      return '${details.permanentCity}, ${details.permanentCountry ?? ''}'.trim();
    }
    final nationality = details.nationalityDisplay?.trim();
    return (nationality == null || nationality.isEmpty) ? null : nationality;
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final permissions = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final canList = siteSupervisorActionAllowed(
      userType: userData?.userType,
      permissions: permissions,
      requiredKeys: [RolePermissionEnum.siteSupervisorList.key],
    );
    final canOpen = canList &&
        (siteSupervisorActionAllowed(
              userType: userData?.userType,
              permissions: permissions,
              requiredKeys: [RolePermissionEnum.siteSupervisorView.key],
            ) ||
            siteSupervisorActionAllowed(
              userType: userData?.userType,
              permissions: permissions,
              requiredKeys: [RolePermissionEnum.siteSupervisorUpdate.key],
            ));

    return Scaffold(
      appBar: CustomAppBar(title: l10n.siteSupervisorDetails),
      body: !canOpen
          ? const AccessDeniedView()
          : BlocBuilder<SiteSupervisorDetailsCubit, SiteSupervisorDetailsState>(
              builder: (context, state) {
                if (state.status is ProgressStatusProcessing ||
                    state.details == null && state.status is! ProgressStatusFailed) {
                  return const Center(child: CircularProgressIndicator());
                }
                final details = state.details;
                if (details == null) {
                  return EmptyDataView(title: l10n.noSiteSupervisorListFound, description: l10n.noDataFound);
                }
                final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
                final isActive = details.isActive == ActiveStatus.active.value;
                final siteNames = _siteNames(details);
                final locationText = _locationText(details);
                final filePathList = details.documents.map((document) => document.fileUrl).toList();

                return SafeArea(
                  child: SingleChildScrollView(
                    physics: const BouncingScrollPhysics(),
                    padding: const EdgeInsets.symmetric(
                      horizontal: Spacing.large,
                      vertical: Spacing.normal,
                    ).copyWith(bottom: Spacing.large),
                    child: Center(
                      child: ConstrainedBox(
                        constraints: LayoutConstraints.medium,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            _buildProfileHeaderCard(
                              context,
                              details: details,
                              localizations: l10n,
                              isActive: isActive,
                              locationText: locationText,
                            ),
                            const Gap(Spacing.medium),
                            _buildQuickStatsStrip(
                              context,
                              details: details,
                              siteName: siteNames,
                              localizations: l10n,
                            ),
                            const Gap(Spacing.medium),
                            _buildSectionCard(
                              context,
                              title: l10n.personalDetails,
                              icon: Icons.person_outline_rounded,
                              children: [
                                _buildDetailGrid([
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.cake_outlined,
                                    label: l10n.dateOfBirth,
                                    value: _formatDate(details.dateOfBirth),
                                  ),
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.public_rounded,
                                    label: l10n.nationalityLabel,
                                    value: details.nationalityDisplay,
                                  ),
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.wc_rounded,
                                    label: l10n.gender,
                                    value: _formatGender(l10n, details.gender),
                                  ),
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.school_outlined,
                                    label: l10n.qualification,
                                    value: details.qualification,
                                  ),
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.badge_outlined,
                                    label: l10n.siteSupervisorId,
                                    value: details.supervisorNumber,
                                  ),
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.phone_outlined,
                                    label: l10n.phoneNumber,
                                    value: details.mobile,
                                  ),
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.email_outlined,
                                    label: l10n.email,
                                    value: details.email,
                                  ),
                                ]),
                              ],
                            ),
                            const Gap(Spacing.medium),
                            _buildSectionCard(
                              context,
                              title: l10n.professionalDetails,
                              icon: Icons.work_outline_rounded,
                              children: [
                                _buildDetailGrid([
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.admin_panel_settings_outlined,
                                    label: l10n.employeeType,
                                    value: l10n.siteSupervisor,
                                  ),
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.storefront_rounded,
                                    label: l10n.site,
                                    value: siteNames,
                                  ),
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.event_rounded,
                                    label: l10n.joinDate,
                                    value: _formatCompanyDate(details.joinDate, timezone),
                                  ),
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.event_available_rounded,
                                    label: l10n.weekOff,
                                    value: _formatWeekOffDays(context, details.weekOffDays),
                                  ),
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.policy_outlined,
                                    label: l10n.leavePolicy,
                                    value: details.leavePolicyName,
                                  ),
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.location_on_outlined,
                                    label: l10n.workLocation,
                                    value: locationText,
                                  ),
                                ]),
                              ],
                            ),
                            const Gap(Spacing.medium),
                            _buildAssignedSitesSection(context, details: details, localizations: l10n),
                            const Gap(Spacing.medium),
                            _buildDocumentsSection(
                              context,
                              details: details,
                              localizations: l10n,
                              filePathList: filePathList,
                            ),
                            const Gap(Spacing.medium),
                            _buildSectionCard(
                              context,
                              title: l10n.identificationDocuments,
                              icon: Icons.assignment_ind_outlined,
                              children: [
                                _buildDetailGrid([
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.credit_card_rounded,
                                    label: l10n.civilIdLabel,
                                    value: details.civilId,
                                  ),
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.event_busy_rounded,
                                    label: l10n.civilIdExpiryDateLabel,
                                    value: _formatDate(details.civilIdExpiryDate),
                                  ),
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.menu_book_rounded,
                                    label: l10n.passportNumber,
                                    value: details.passportNumber,
                                  ),
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.event_repeat_rounded,
                                    label: l10n.passportExpiryDate,
                                    value: _formatDate(details.passportExpiryDate),
                                  ),
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.drive_eta_outlined,
                                    label: l10n.drivingLicenceNumber,
                                    value: details.drivingLicence,
                                  ),
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.event_note_rounded,
                                    label: l10n.drivingLicenceExpiryDate,
                                    value: _formatDate(details.drivingLicenceExpiryDate),
                                  ),
                                ]),
                              ],
                            ),
                            if ((details.height?.trim().isNotEmpty ?? false) ||
                                (details.weight?.trim().isNotEmpty ?? false)) ...[
                              const Gap(Spacing.medium),
                              _buildSectionCard(
                                context,
                                title: l10n.physicalDetails,
                                icon: Icons.straighten_rounded,
                                children: [
                                  _buildDetailGrid([
                                    _buildDetailItem(
                                      context,
                                      icon: Icons.height_rounded,
                                      label: '${l10n.height} (CM)',
                                      value: details.height,
                                    ),
                                    _buildDetailItem(
                                      context,
                                      icon: Icons.monitor_weight_outlined,
                                      label: '${l10n.weight} (KG)',
                                      value: details.weight,
                                    ),
                                  ]),
                                ],
                              ),
                            ],
                            const Gap(Spacing.medium),
                            _buildSectionCard(
                              context,
                              title: l10n.locationInformation,
                              icon: Icons.location_on_outlined,
                              children: [
                                Text(
                                  l10n.permanentAddress,
                                  style: context.textTheme.titleSmall?.copyWith(
                                    fontWeight: FontWeight.bold,
                                    color: context.colorScheme.onSurface,
                                  ),
                                ),
                                const Gap(Spacing.small),
                                _buildDetailItem(
                                  context,
                                  icon: Icons.home_rounded,
                                  label: l10n.fullAddress,
                                  value: details.address,
                                ),
                                const Gap(Spacing.small),
                                _buildDetailGrid([
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.public_rounded,
                                    label: l10n.country,
                                    value: details.permanentCountry,
                                  ),
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.map_outlined,
                                    label: l10n.state,
                                    value: details.permanentState,
                                  ),
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.location_city_rounded,
                                    label: l10n.city,
                                    value: details.permanentCity,
                                  ),
                                ]),
                                const Gap(Spacing.medium),
                                Text(
                                  l10n.presentAddressLabel,
                                  style: context.textTheme.titleSmall?.copyWith(
                                    fontWeight: FontWeight.bold,
                                    color: context.colorScheme.onSurface,
                                  ),
                                ),
                                const Gap(Spacing.small),
                                _buildDetailItem(
                                  context,
                                  icon: Icons.home_outlined,
                                  label: l10n.fullAddress,
                                  value: details.presentAddress,
                                ),
                                const Gap(Spacing.small),
                                _buildDetailGrid([
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.public_rounded,
                                    label: l10n.country,
                                    value: details.presentCountry,
                                  ),
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.map_outlined,
                                    label: l10n.state,
                                    value: details.presentState,
                                  ),
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.location_city_rounded,
                                    label: l10n.city,
                                    value: details.presentCity,
                                  ),
                                ]),
                              ],
                            ),
                            if ((details.notes ?? '').trim().isNotEmpty) ...[
                              const Gap(Spacing.medium),
                              _buildSectionCard(
                                context,
                                title: l10n.notes,
                                icon: Icons.notes_rounded,
                                children: [
                                  _buildDetailItem(
                                    context,
                                    icon: Icons.description_outlined,
                                    label: l10n.notes,
                                    value: details.notes,
                                  ),
                                ],
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
                  ),
                );
              },
            ),
    );
  }

  Widget _buildProfileHeaderCard(
    BuildContext context, {
    required SiteSupervisorDetails details,
    required AppLocalizations localizations,
    required bool isActive,
    required String? locationText,
  }) {
    final colorScheme = context.colorScheme;
    final supervisorNumber = details.supervisorNumber;
    final hasSupervisorNumber = supervisorNumber != null && supervisorNumber.trim().isNotEmpty;
    final hasLocation = locationText != null && locationText.trim().isNotEmpty;

    return Container(
      decoration: BoxDecoration(
        borderRadius: ShapeBorderRadius.large,
        border: Border.all(color: colorScheme.onPrimaryContainer.applyOpacity(0.5)),
        boxShadow: [
          BoxShadow(
            color: colorScheme.shadow.applyOpacity(0.04),
            blurRadius: 14,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      padding: const EdgeInsets.all(Spacing.normal + 2),
      child: Column(
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Stack(
                children: [
                  Container(
                    padding: const EdgeInsets.all(3),
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      border: Border.all(color: colorScheme.primary.applyOpacity(0.6), width: 2),
                      gradient: LinearGradient(
                        colors: [
                          colorScheme.primary.applyOpacity(0.2),
                          colorScheme.primaryContainer.applyOpacity(0.4),
                        ],
                      ),
                    ),
                    child: ClipOval(
                      child: (details.profileImage != null && details.profileImage.toString().isNotEmpty)
                          ? NetworkImageBuilder(
                              imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${details.profileImage}',
                              height: 72,
                              width: 72,
                              fit: BoxFit.cover,
                              placeholderBuilder: (context) => const UserAvatar(),
                            )
                          : Container(
                              height: 72,
                              width: 72,
                              color: colorScheme.primary,
                              alignment: Alignment.center,
                              child: Text(
                                (details.name ?? 'S').toDefaultProfile(),
                                style: context.textTheme.headlineMedium?.copyWith(
                                  color: colorScheme.onPrimary,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ),
                    ),
                  ),
                  Positioned(
                    bottom: 2,
                    right: 2,
                    child: Container(
                      width: 15,
                      height: 15,
                      decoration: BoxDecoration(
                        color: isActive ? const Color(0xFF10B981) : colorScheme.outline,
                        shape: BoxShape.circle,
                        border: Border.all(color: colorScheme.surface, width: 2.5),
                      ),
                    ),
                  ),
                ],
              ),
              const Gap(Spacing.normal),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      details.name ?? '-',
                      style: context.textTheme.titleLarge?.copyWith(
                        fontWeight: FontWeight.bold,
                        fontSize: 20,
                        color: colorScheme.onSurface,
                      ),
                    ),
                    const Gap(2),
                    Text(
                      localizations.siteSupervisor,
                      style: context.textTheme.bodyMedium?.copyWith(
                        color: colorScheme.onPrimaryContainer,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const Gap(Spacing.small),
                    Wrap(
                      spacing: Spacing.small,
                      runSpacing: 6,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        if (hasSupervisorNumber)
                          InkWell(
                            onTap: () {
                              Clipboard.setData(ClipboardData(text: supervisorNumber)).then((_) {
                                if (context.mounted) {
                                  showSuccessMessage(context: context, content: localizations.copiedToClipboard);
                                }
                              });
                            },
                            borderRadius: ShapeBorderRadius.small,
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                              decoration: BoxDecoration(
                                color: colorScheme.surfaceContainerHighest.applyOpacity(0.6),
                                borderRadius: ShapeBorderRadius.small,
                                border: Border.all(color: colorScheme.outlineVariant.applyOpacity(0.4)),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Text(
                                    'ID: $supervisorNumber',
                                    style: context.textTheme.labelSmall?.copyWith(
                                      fontWeight: FontWeight.w700,
                                      color: colorScheme.onSurfaceVariant,
                                    ),
                                  ),
                                  const Gap(4),
                                  Icon(Icons.copy_rounded, size: 12, color: colorScheme.onSurfaceVariant),
                                ],
                              ),
                            ),
                          ),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                          decoration: BoxDecoration(
                            color: isActive
                                ? const Color(0xFF10B981).withValues(alpha: 0.15)
                                : colorScheme.surfaceContainerHighest,
                            borderRadius: ShapeBorderRadius.small,
                            border: Border.all(
                              color: isActive
                                  ? const Color(0xFF10B981).withValues(alpha: 0.4)
                                  : colorScheme.outlineVariant,
                            ),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Container(
                                width: 6,
                                height: 6,
                                decoration: BoxDecoration(
                                  color: isActive ? const Color(0xFF10B981) : colorScheme.onSurfaceVariant,
                                  shape: BoxShape.circle,
                                ),
                              ),
                              const Gap(5),
                              Text(
                                isActive ? localizations.active : localizations.inactive,
                                style: context.textTheme.labelSmall?.copyWith(
                                  color: isActive ? const Color(0xFF10B981) : colorScheme.onSurfaceVariant,
                                  fontWeight: FontWeight.bold,
                                  fontSize: 11,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
          if (details.email?.isNotEmpty == true || details.mobile?.isNotEmpty == true || hasLocation) ...[
            const Gap(Spacing.normal),
            const CommonDivider(paddingSize: Spacing.none),
            const Gap(Spacing.small + 2),
            Wrap(
              spacing: Spacing.medium,
              runSpacing: 8,
              children: [
                if (details.email?.isNotEmpty == true)
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.email_outlined, size: 15, color: colorScheme.onPrimaryContainer),
                      const Gap(6),
                      ConstrainedBox(
                        constraints: const BoxConstraints(maxWidth: 160),
                        child: Text(
                          details.email!,
                          style: context.textTheme.bodySmall?.copyWith(
                            color: colorScheme.onPrimaryContainer,
                            fontWeight: FontWeight.w500,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ],
                  ),
                if (details.mobile?.isNotEmpty == true)
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.phone_outlined, size: 15, color: colorScheme.onPrimaryContainer),
                      const Gap(6),
                      Text(
                        details.mobile!,
                        style: context.textTheme.bodySmall?.copyWith(
                          color: colorScheme.onPrimaryContainer,
                          fontWeight: FontWeight.w500,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                  ),
                if (hasLocation)
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.location_on_outlined, size: 15, color: colorScheme.onPrimaryContainer),
                      const Gap(6),
                      ConstrainedBox(
                        constraints: const BoxConstraints(maxWidth: 160),
                        child: Text(
                          locationText,
                          style: context.textTheme.bodySmall?.copyWith(
                            color: colorScheme.onPrimaryContainer,
                            fontWeight: FontWeight.w500,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ],
                  ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildQuickStatsStrip(
    BuildContext context, {
    required SiteSupervisorDetails details,
    required String? siteName,
    required AppLocalizations localizations,
  }) {
    final colorScheme = context.colorScheme;
    final stats = [
      (
        icon: Icons.work_history_outlined,
        value: _experienceValue(details.experience),
        label: localizations.experience,
      ),
      (
        icon: Icons.storefront_rounded,
        value: siteName ?? '-',
        label: localizations.site,
      ),
      (
        icon: Icons.calendar_month_rounded,
        value: _formatWeekOffDays(context, details.weekOffDays, short: true) ?? '-',
        label: localizations.weekOff,
      ),
      (
        icon: Icons.policy_outlined,
        value: details.leavePolicyName ?? '-',
        label: localizations.leavePolicy,
      ),
    ];

    return LayoutBuilder(
      builder: (context, constraints) {
        final useRowGrid = constraints.maxWidth > 550;
        if (useRowGrid) {
          return Row(
            children: stats
                .map(
                  (item) => Expanded(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 4),
                      child: _buildStatCard(context, item: item, colorScheme: colorScheme),
                    ),
                  ),
                )
                .toList(),
          );
        }

        return SizedBox(
          height: 104,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            physics: const BouncingScrollPhysics(),
            itemCount: stats.length,
            separatorBuilder: (_, _) => const Gap(Spacing.small),
            itemBuilder: (context, index) {
              return SizedBox(
                width: 154,
                child: _buildStatCard(context, item: stats[index], colorScheme: colorScheme),
              );
            },
          ),
        );
      },
    );
  }

  Widget _buildStatCard(
    BuildContext context, {
    required ({IconData icon, String label, String value}) item,
    required ColorScheme colorScheme,
  }) {
    return Tooltip(
      message: '${item.label}: ${item.value}',
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: () {
            ScaffoldMessenger.of(context).hideCurrentSnackBar();
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text('${item.label}: ${item.value}'),
                duration: const Duration(seconds: 2),
                behavior: SnackBarBehavior.floating,
              ),
            );
          },
          borderRadius: ShapeBorderRadius.medium,
          child: Container(
            padding: const EdgeInsets.all(Spacing.small + 2),
            decoration: BoxDecoration(
              color: colorScheme.surface,
              borderRadius: ShapeBorderRadius.medium,
              border: Border.all(color: colorScheme.onPrimaryContainer.applyOpacity(0.4)),
              boxShadow: [
                BoxShadow(
                  color: colorScheme.shadow.applyOpacity(0.03),
                  blurRadius: 8,
                  offset: const Offset(0, 2),
                ),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Container(
                  padding: const EdgeInsets.all(7),
                  decoration: BoxDecoration(
                    color: colorScheme.primary.applyOpacity(0.12),
                    borderRadius: ShapeBorderRadius.small,
                  ),
                  child: Icon(item.icon, size: 18, color: colorScheme.onPrimaryContainer),
                ),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      item.value,
                      style: context.textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.bold,
                        fontSize: 13,
                        color: colorScheme.onSurface,
                      ),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    const Gap(1),
                    Text(
                      item.label,
                      style: context.textTheme.bodySmall?.copyWith(
                        color: colorScheme.onSurfaceVariant,
                        fontSize: 11,
                        fontWeight: FontWeight.w500,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildAssignedSitesSection(
    BuildContext context, {
    required SiteSupervisorDetails details,
    required AppLocalizations localizations,
  }) {
    final colorScheme = context.colorScheme;
    return _buildSectionCard(
      context,
      title: localizations.assignedSites,
      icon: Icons.storefront_rounded,
      children: [
        if (details.sites.isEmpty)
          Text(localizations.noDataFound, style: context.textTheme.bodyMedium)
        else
          LayoutBuilder(
            builder: (context, constraints) {
              final isWide = constraints.maxWidth > 500;
              final itemWidth = isWide ? (constraints.maxWidth - 12) / 2 : constraints.maxWidth;
              return Wrap(
                spacing: 12,
                runSpacing: 10,
                children: details.sites.map((site) {
                  final active = site.isActive == ActiveStatus.active.value;
                  final statusColor = active ? const Color(0xFF10B981) : colorScheme.onSurfaceVariant;
                  return Container(
                    width: itemWidth,
                    padding: const EdgeInsets.all(Spacing.small + 2),
                    decoration: BoxDecoration(
                      color: statusColor.withValues(alpha: 0.1),
                      borderRadius: ShapeBorderRadius.medium,
                      border: Border.all(color: statusColor.withValues(alpha: 0.3)),
                    ),
                    child: Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(8),
                          decoration: BoxDecoration(
                            color: colorScheme.surfaceContainerHighest.applyOpacity(0.5),
                            borderRadius: ShapeBorderRadius.small,
                          ),
                          child: Icon(Icons.storefront_rounded, size: 18, color: colorScheme.onPrimaryContainer),
                        ),
                        const Gap(Spacing.small + 2),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                site.name ?? '-',
                                style: context.textTheme.bodyMedium?.copyWith(
                                  fontWeight: FontWeight.bold,
                                  fontSize: 13,
                                  color: colorScheme.onSurface,
                                ),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                              const Gap(2),
                              Text(
                                active ? localizations.active : localizations.inactive,
                                style: context.textTheme.labelSmall?.copyWith(
                                  color: statusColor,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  );
                }).toList(),
              );
            },
          ),
      ],
    );
  }

  Widget _buildDocumentsSection(
    BuildContext context, {
    required SiteSupervisorDetails details,
    required AppLocalizations localizations,
    required List<String?> filePathList,
  }) {
    final colorScheme = context.colorScheme;
    final hasPassport = details.passportNumber != null && details.passportNumber!.trim().isNotEmpty;
    final hasCivilId = details.civilId != null && details.civilId!.trim().isNotEmpty;
    final hasLicense = details.drivingLicence != null && details.drivingLicence!.trim().isNotEmpty;

    final docStatusItems = [
      (
        title: localizations.civilIdLabel,
        status: hasCivilId ? 'Verified' : 'Pending',
        isVerified: hasCivilId,
        icon: Icons.badge_outlined,
      ),
      (
        title: localizations.passportNumber,
        status: hasPassport ? 'Verified' : 'Not Uploaded',
        isVerified: hasPassport,
        icon: Icons.menu_book_rounded,
      ),
      (
        title: localizations.drivingLicenceNumber,
        status: hasLicense ? 'Verified' : 'Pending',
        isVerified: hasLicense,
        icon: Icons.drive_eta_outlined,
      ),
    ];

    return _buildSectionCard(
      context,
      title: localizations.documents,
      icon: Icons.folder_open_rounded,
      children: [
        LayoutBuilder(
          builder: (context, constraints) {
            final isWide = constraints.maxWidth > 500;
            final itemWidth = isWide ? (constraints.maxWidth - 12) / 2 : constraints.maxWidth;
            return Wrap(
              spacing: 12,
              runSpacing: 10,
              children: docStatusItems.map((item) {
                final isVerified = item.isVerified;
                final isPending = item.status == 'Pending';
                final statusColor = isVerified
                    ? const Color(0xFF10B981)
                    : (isPending ? const Color(0xFFF59E0B) : const Color(0xFFEF4444));
                return Container(
                  width: itemWidth,
                  padding: const EdgeInsets.all(Spacing.small + 2),
                  decoration: BoxDecoration(
                    color: statusColor.withValues(alpha: 0.1),
                    borderRadius: ShapeBorderRadius.medium,
                    border: Border.all(color: statusColor.withValues(alpha: 0.3)),
                  ),
                  child: Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(8),
                        decoration: BoxDecoration(
                          color: colorScheme.surfaceContainerHighest.applyOpacity(0.5),
                          borderRadius: ShapeBorderRadius.small,
                        ),
                        child: Icon(item.icon, size: 18, color: context.colorScheme.onPrimaryContainer),
                      ),
                      const Gap(Spacing.small + 2),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              item.title,
                              style: context.textTheme.bodyMedium?.copyWith(
                                fontWeight: FontWeight.bold,
                                fontSize: 13,
                                color: colorScheme.onSurface,
                              ),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                            const Gap(2),
                            Row(
                              children: [
                                Icon(
                                  isVerified
                                      ? Icons.check_circle_rounded
                                      : (isPending ? Icons.access_time_rounded : Icons.cancel_rounded),
                                  size: 13,
                                  color: statusColor,
                                ),
                                const Gap(4),
                                Text(
                                  item.status,
                                  style: context.textTheme.labelSmall?.copyWith(
                                    color: statusColor,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                );
              }).toList(),
            );
          },
        ),
        if (details.documents.isNotEmpty) ...[
          const Gap(Spacing.medium),
          BuildFileGrid(
            onDocumentTap: (filePath) {
              context.push('${context.currentPath}/document-view', extra: filePath);
            },
            showRemoveImageButton: false,
            showUploadFileButton: false,
            onRemoveFile: (index) {},
            selectImageList: filePathList,
            onAddMoreDocuments: () {},
          ),
        ],
      ],
    );
  }

  Widget _buildSectionCard(
    BuildContext context, {
    required String title,
    required IconData icon,
    required List<Widget> children,
  }) {
    final colorScheme = context.colorScheme;
    return Container(
      decoration: BoxDecoration(
        color: colorScheme.surface,
        borderRadius: ShapeBorderRadius.large,
        border: Border.all(color: colorScheme.onPrimaryContainer.applyOpacity(0.4)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.small + 4),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(7),
                  decoration: BoxDecoration(
                    color: colorScheme.primary.applyOpacity(0.12),
                    borderRadius: ShapeBorderRadius.small,
                  ),
                  child: Icon(icon, size: 18, color: colorScheme.onPrimaryContainer),
                ),
                const Gap(Spacing.small + 2),
                Expanded(
                  child: Text(
                    title,
                    style: context.textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.bold,
                      color: colorScheme.onSurface,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const CommonDivider(paddingSize: Spacing.none),
          Padding(
            padding: const EdgeInsets.all(Spacing.normal),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: children),
          ),
        ],
      ),
    );
  }

  Widget _buildDetailGrid(List<Widget> items) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final crossAxisCount = constraints.maxWidth > 340 ? 2 : 1;
        if (crossAxisCount == 1) {
          return Column(
            children: items
                .map(
                  (item) => Padding(
                    padding: const EdgeInsets.only(bottom: Spacing.medium),
                    child: item,
                  ),
                )
                .toList(),
          );
        }

        final rows = <Widget>[];
        for (var i = 0; i < items.length; i += crossAxisCount) {
          final rowItems = <Widget>[];
          for (var j = 0; j < crossAxisCount; j++) {
            if (i + j < items.length) {
              rowItems.add(Expanded(child: items[i + j]));
            } else {
              rowItems.add(const Expanded(child: SizedBox.shrink()));
            }
            if (j < crossAxisCount - 1) {
              rowItems.add(const Gap(Spacing.small));
            }
          }
          rows.add(
            Padding(
              padding: const EdgeInsets.only(bottom: Spacing.medium),
              child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: rowItems),
            ),
          );
        }
        return Column(children: rows);
      },
    );
  }

  Widget _buildDetailItem(
    BuildContext context, {
    required IconData icon,
    required String label,
    required String? value,
  }) {
    final colorScheme = context.colorScheme;
    final isNotEmpty =
        value != null && value.trim().isNotEmpty && value != '-' && value.trim().toLowerCase() != 'not specified';

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          padding: const EdgeInsets.all(7),
          decoration: BoxDecoration(
            color: colorScheme.primary.applyOpacity(0.12),
            borderRadius: ShapeBorderRadius.small,
          ),
          child: Icon(icon, size: 16, color: colorScheme.onPrimaryContainer),
        ),
        const Gap(Spacing.small),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                label,
                style: context.textTheme.bodySmall?.copyWith(
                  color: colorScheme.onSurfaceVariant,
                  fontSize: 11,
                ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
              const Gap(2),
              Text(
                isNotEmpty ? value : '-',
                style: context.textTheme.bodyMedium?.copyWith(
                  fontWeight: isNotEmpty ? FontWeight.bold : FontWeight.normal,
                  color: colorScheme.onSurface,
                  fontSize: 13,
                ),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
            ],
          ),
        ),
      ],
    );
  }
}
