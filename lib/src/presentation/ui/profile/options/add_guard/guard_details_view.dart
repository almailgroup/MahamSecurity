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
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_leave_balance_dialog.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/logic/guard_details_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/logic/guard_details_state.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

class GuardDetailsView extends StatelessWidget {
  final GuardResponseData? initialGuardDetails;

  const GuardDetailsView({super.key, this.initialGuardDetails});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) {
        final cubit = GuardDetailsCubit(
          guardRepository: RepositoryProvider.of<GuardRepository>(context),
          companyRepository: RepositoryProvider.of<CompanyRepository>(context),
        );
        if (initialGuardDetails?.id != null) {
          cubit.fetchGuardDetails(initialGuardDetails!.id!);
        }
        return cubit;
      },
      child: _GuardDetailsContent(initialGuardDetails: initialGuardDetails),
    );
  }
}

class _GuardDetailsContent extends StatelessWidget {
  final GuardResponseData? initialGuardDetails;

  const _GuardDetailsContent({this.initialGuardDetails});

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

  String? _formatGender(String? gender) {
    if (gender == null || gender.trim().isEmpty) return null;
    final clean = gender.trim();
    return clean[0].toUpperCase() + clean.substring(1).toLowerCase();
  }

  String? _formatWeekOffDays(
    BuildContext context,
    List<int>? weekOffDays, {
    bool short = false,
  }) {
    if (weekOffDays == null || weekOffDays.isEmpty) return null;
    final locale = Localizations.localeOf(context).toString();
    final formatter = short ? DateFormat.E(locale) : DateFormat.EEEE(locale);

    return weekOffDays.map((d) {
      final normalizedIndex = (d == 7 || d == 0) ? 0 : d;
      final refDate = DateTime(2026, 1, 4 + normalizedIndex);
      return formatter.format(refDate);
    }).join(', ');
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final colorScheme = context.colorScheme;

    return BlocBuilder<GuardDetailsCubit, GuardDetailsState>(
      builder: (context, state) {
        final guardDetails = state is GuardDetailsSuccess ? state.guardDetails : initialGuardDetails;
        final siteName = state is GuardDetailsSuccess ? state.siteName : null;
        final guard = guardDetails?.guard;
        final address = guardDetails?.address;
        final guardType = guardDetails?.guardType;
        final filePathList = guardDetails?.guardDocuments?.map((e) => e.fileUrl).toList();

        final isActive = guardDetails?.isActive == ActiveStatus.active.value;

        final effectiveNationality =
            guard?.nationalityDisplay ??
                guardDetails?.nationalityDisplay ??
                guardDetails?.nationalityCountry?.nationality ??
                guardDetails?.nationalityCountry?.name ??
                guard?.nationality;

        final effectiveSiteName = guardDetails?.siteDetails?.name ?? siteName ?? guard?.siteId ?? guardDetails?.siteId;
        final effectiveLeavePolicy =
            guardDetails?.leavePolicyDetails?.policyName ?? guard?.leavePolicyId ?? guardDetails?.leavePolicyId;

        final permAddress =
            address ??
                (guardDetails?.permanentAddressLocation != null
                    ? Address(
                  fullAddress: guardDetails?.permanentAddressLocation?.fullAddress,
                  country: guardDetails?.permanentAddressLocation?.country,
                  state: guardDetails?.permanentAddressLocation?.state,
                  city: guardDetails?.permanentAddressLocation?.city,
                  street: null,
                  zipCode: null,
                )
                    : null);

        final presAddress =
            guard?.presentAddress ??
                (guardDetails?.presentAddressLocation != null
                    ? Address(
                  fullAddress: guardDetails?.presentAddressLocation?.fullAddress,
                  country: guardDetails?.presentAddressLocation?.country,
                  state: guardDetails?.presentAddressLocation?.state,
                  city: guardDetails?.presentAddressLocation?.city,
                  street: null,
                  zipCode: null,
                )
                    : null);

        final guardId = guardDetails?.id ?? initialGuardDetails?.id;

        return Scaffold(
          appBar: CustomAppBar(
            title: localizations.employeeDetails,
            action: [
              if (guardId != null)
                IconButton(
                  tooltip: localizations.payrollHistory,
                  icon: const Icon(Icons.payments_outlined),
                  onPressed: () {
                    context.push('${context.currentPath}/payroll-guard-detail', extra: guardId);
                  },
                ),
            ],
          ),
          body: SafeArea(
            child: state is GuardDetailsLoading && initialGuardDetails == null
                ? const Center(child: CircularProgressIndicator())
                : state is GuardDetailsFailure && initialGuardDetails == null
                ? Center(child: Text(state.message))
                : SingleChildScrollView(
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
                      // ── 1. Hero Header Profile Card ──────────────────────
                      _buildProfileHeaderCard(
                        context,
                        guardDetails: guardDetails,
                        localizations: localizations,
                        isActive: isActive,
                      ),
                      const Gap(Spacing.medium),

                      // ── 2. Quick Stats Metric Grid ───────────────────────
                      _buildQuickStatsStrip(
                        context,
                        guardDetails: guardDetails,
                        siteName: effectiveSiteName,
                        leavePolicy: effectiveLeavePolicy,
                        localizations: localizations,
                      ),
                      const Gap(Spacing.medium),

                      // ── 3. Section: Personal Details ─────────────────────
                      _buildSectionCard(
                        context,
                        title: localizations.personalDetails,
                        icon: Icons.person_outline_rounded,
                        children: [
                          _buildDetailGrid([
                            _buildDetailItem(
                              context,
                              icon: Icons.cake_outlined,
                              label: localizations.dateOfBirth,
                              value: _formatDate(guard?.dateOfBirth),
                            ),
                            _buildDetailItem(
                              context,
                              icon: Icons.public_rounded,
                              label: localizations.nationalityLabel,
                              value: effectiveNationality,
                            ),
                            _buildDetailItem(
                              context,
                              icon: Icons.wc_rounded,
                              label: localizations.gender,
                              value: _formatGender(guard?.gender),
                            ),
                            _buildDetailItem(
                              context,
                              icon: Icons.school_outlined,
                              label: localizations.qualification,
                              value: guard?.qualification,
                            ),
                            _buildDetailItem(
                              context,
                              icon: Icons.badge_outlined,
                              label: localizations.employeeIdLabel,
                              value: guard?.guardNumber,
                            ),
                            _buildDetailItem(
                              context,
                              icon: Icons.phone_outlined,
                              label: localizations.phoneNumber,
                              value: guardDetails?.mobile,
                            ),
                            _buildDetailItem(
                              context,
                              icon: Icons.email_outlined,
                              label: localizations.email,
                              value: guardDetails?.email,
                            ),
                          ]),
                        ],
                      ),
                      const Gap(Spacing.medium),

                      // ── 4. Section: Employment Details ───────────────────
                      _buildSectionCard(
                        context,
                        title: localizations.professionalDetails,
                        icon: Icons.work_outline_rounded,
                        children: [
                          _buildDetailGrid([
                            _buildDetailItem(
                              context,
                              icon: Icons.admin_panel_settings_outlined,
                              label: localizations.employeeType,
                              value: guardType?.title,
                            ),
                            _buildDetailItem(
                              context,
                              icon: Icons.storefront_rounded,
                              label: localizations.site,
                              value: effectiveSiteName,
                            ),
                            _buildDetailItem(
                              context,
                              icon: Icons.event_rounded,
                              label: localizations.joinDate,
                              value: _formatDate(guard?.joinDate),
                            ),
                            _buildDetailItem(
                              context,
                              icon: Icons.event_available_rounded,
                              label: localizations.weekOff,
                              value: _formatWeekOffDays(context, guard?.weekOffDays),
                            ),
                            _buildDetailItem(
                              context,
                              icon: Icons.policy_outlined,
                              label: localizations.leavePolicy,
                              value: effectiveLeavePolicy,
                              actionLabel: guardId == null ? null : localizations.viewLeaveBalance,
                              onAction: guardId == null
                                  ? null
                                  : () => showGuardLeaveBalanceDialog(
                                      context,
                                      guardId: guardId,
                                      policyName: effectiveLeavePolicy,
                                    ),
                            ),
                            _buildDetailItem(
                              context,
                              icon: Icons.location_on_outlined,
                              label: localizations.workLocation,
                              value: presAddress?.city != null
                                  ? '${presAddress?.city}, ${presAddress?.country ?? ''}'
                                  : (permAddress?.city != null
                                  ? '${permAddress?.city}, ${permAddress?.country ?? ''}'
                                  : null),
                            ),
                          ]),
                        ],
                      ),
                      const Gap(Spacing.medium),

                      // ── 5. Section: Documents ────────────────────────────
                      _buildDocumentsSection(
                        context,
                        guardDetails: guardDetails,
                        localizations: localizations,
                        filePathList: filePathList,
                      ),
                      const Gap(Spacing.medium),

                      // ── 6. Section: Identity Documents ───────────────────
                      _buildSectionCard(
                        context,
                        title: localizations.identificationDocuments,
                        icon: Icons.assignment_ind_outlined,
                        children: [
                          _buildDetailGrid([
                            _buildDetailItem(
                              context,
                              icon: Icons.credit_card_rounded,
                              label: localizations.civilIdLabel,
                              value: guard?.civilId,
                            ),
                            _buildDetailItem(
                              context,
                              icon: Icons.event_busy_rounded,
                              label: localizations.civilIdExpiryDateLabel,
                              value: _formatDate(guard?.civilIdExpiryDate),
                            ),
                            _buildDetailItem(
                              context,
                              icon: Icons.menu_book_rounded,
                              label: localizations.passportNumber,
                              value: guard?.passportNumber,
                            ),
                            _buildDetailItem(
                              context,
                              icon: Icons.event_repeat_rounded,
                              label: localizations.passportExpiryDate,
                              value: _formatDate(guard?.passportExpiryDate),
                            ),
                            _buildDetailItem(
                              context,
                              icon: Icons.drive_eta_outlined,
                              label: localizations.drivingLicenceNumber,
                              value: guard?.drivingLicence,
                            ),
                            _buildDetailItem(
                              context,
                              icon: Icons.event_note_rounded,
                              label: localizations.drivingLicenceExpiryDate,
                              value: _formatDate(guard?.drivingLicenceExpiryDate),
                            ),
                          ]),
                        ],
                      ),
                      const Gap(Spacing.medium),

                      // ── 7. Section: Physical Details ─────────────────────
                      if ((guard?.height?.trim().isNotEmpty ?? false) ||
                          (guard?.weight?.trim().isNotEmpty ?? false)) ...[
                        _buildSectionCard(
                          context,
                          title: localizations.physicalDetails,
                          icon: Icons.straighten_rounded,
                          children: [
                            _buildDetailGrid([
                              _buildDetailItem(
                                context,
                                icon: Icons.height_rounded,
                                label: '${localizations.height} (CM)',
                                value: guard?.height,
                              ),
                              _buildDetailItem(
                                context,
                                icon: Icons.monitor_weight_outlined,
                                label: '${localizations.weight} (KG)',
                                value: guard?.weight,
                              ),
                            ]),
                          ],
                        ),
                        const Gap(Spacing.medium),
                      ],

                      // ── 8. Section: Location Information ─────────────────
                      _buildSectionCard(
                        context,
                        title: localizations.locationInformation,
                        icon: Icons.location_on_outlined,
                        children: [
                          if (permAddress != null) ...[
                            Text(
                              localizations.permanentAddress,
                              style: context.textTheme.titleSmall?.copyWith(
                                fontWeight: FontWeight.bold,
                                color: colorScheme.onSurface,
                              ),
                            ),
                            const Gap(Spacing.small),
                            _buildDetailItem(
                              context,
                              icon: Icons.home_rounded,
                              label: localizations.fullAddress,
                              value: permAddress.fullAddress,
                            ),
                            const Gap(Spacing.small),
                            _buildDetailGrid([
                              _buildDetailItem(
                                context,
                                icon: Icons.public_rounded,
                                label: localizations.country,
                                value: permAddress.country,
                              ),
                              _buildDetailItem(
                                context,
                                icon: Icons.map_outlined,
                                label: localizations.state,
                                value: permAddress.state,
                              ),
                              _buildDetailItem(
                                context,
                                icon: Icons.location_city_rounded,
                                label: localizations.city,
                                value: permAddress.city,
                              ),
                            ]),
                            const Gap(Spacing.medium),
                          ],
                          if (presAddress != null) ...[
                            Text(
                              localizations.presentAddressLabel,
                              style: context.textTheme.titleSmall?.copyWith(
                                fontWeight: FontWeight.bold,
                                color: colorScheme.onSurface,
                              ),
                            ),
                            const Gap(Spacing.small),
                            _buildDetailItem(
                              context,
                              icon: Icons.home_outlined,
                              label: localizations.fullAddress,
                              value: presAddress.fullAddress,
                            ),
                            const Gap(Spacing.small),
                            _buildDetailGrid([
                              _buildDetailItem(
                                context,
                                icon: Icons.public_rounded,
                                label: localizations.country,
                                value: presAddress.country,
                              ),
                              _buildDetailItem(
                                context,
                                icon: Icons.map_outlined,
                                label: localizations.state,
                                value: presAddress.state,
                              ),
                              _buildDetailItem(
                                context,
                                icon: Icons.location_city_rounded,
                                label: localizations.city,
                                value: presAddress.city,
                              ),
                            ]),
                          ],
                        ],
                      ),
                      const Gap(Spacing.medium),

                      // ── 9. Section: Additional Notes ────────────────────
                      if (guard?.notes != null && guard!.notes!.trim().isNotEmpty) ...[
                        _buildSectionCard(
                          context,
                          title: localizations.notes,
                          icon: Icons.notes_rounded,
                          children: [
                            _buildDetailItem(
                              context,
                              icon: Icons.description_outlined,
                              label: localizations.notes,
                              value: guard.notes,
                            ),
                          ],
                        ),
                        const Gap(Spacing.medium),
                      ],
                    ],
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }

  // ── 1. Hero Header Profile Card ─────────────────────────────────────────────
  Widget _buildProfileHeaderCard(
      BuildContext context, {
        required GuardResponseData? guardDetails,
        required AppLocalizations localizations,
        required bool isActive,
      }) {
    final colorScheme = context.colorScheme;
    final guard = guardDetails?.guard;
    final guardType = guardDetails?.guardType;

    final effectiveNationality =
        guard?.nationalityDisplay ??
            guardDetails?.nationalityDisplay ??
            guardDetails?.nationalityCountry?.nationality ??
            guardDetails?.nationalityCountry?.name ??
            guard?.nationality;

    final presAddress =
        guard?.presentAddress ??
            (guardDetails?.presentAddressLocation != null
                ? Address(
              fullAddress: guardDetails?.presentAddressLocation?.fullAddress,
              country: guardDetails?.presentAddressLocation?.country,
              state: guardDetails?.presentAddressLocation?.state,
              city: guardDetails?.presentAddressLocation?.city,
              street: null,
              zipCode: null,
            )
                : null);

    final permAddress =
        guardDetails?.address ??
            (guardDetails?.permanentAddressLocation != null
                ? Address(
              fullAddress: guardDetails?.permanentAddressLocation?.fullAddress,
              country: guardDetails?.permanentAddressLocation?.country,
              state: guardDetails?.permanentAddressLocation?.state,
              city: guardDetails?.permanentAddressLocation?.city,
              street: null,
              zipCode: null,
            )
                : null);

    final String? locationText = presAddress?.city != null
        ? '${presAddress?.city}, ${presAddress?.country ?? ''}'
        : (permAddress?.city != null
        ? '${permAddress?.city}, ${permAddress?.country ?? ''}'
        : effectiveNationality);
    final bool hasLocation = locationText != null && locationText.trim().isNotEmpty;
    final guardNumber = guard?.guardNumber;
    final bool hasGuardNumber = guardNumber != null && guardNumber.trim().isNotEmpty;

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
                      child: (guardDetails?.profileImage != null && guardDetails!.profileImage.toString().isNotEmpty)
                          ? NetworkImageBuilder(
                        imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${guardDetails.profileImage}',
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
                          (guardDetails?.name ?? 'G').toDefaultProfile(),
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
                      guardDetails?.name ?? '-',
                      style: context.textTheme.titleLarge?.copyWith(
                        fontWeight: FontWeight.bold,
                        fontSize: 20,
                        color: colorScheme.onSurface,
                      ),
                    ),
                    const Gap(2),
                    Text(
                      guardType?.title ?? 'Security Guard',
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
                        if (hasGuardNumber)
                          InkWell(
                            onTap: () {
                              Clipboard.setData(ClipboardData(text: guardNumber)).then((_) {
                                if (context.mounted) {
                                  showSuccessMessage(
                                    context: context,
                                    content: localizations.copiedToClipboard,
                                  );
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
                                    'ID: $guardNumber',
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
          if (guardDetails?.email?.isNotEmpty == true ||
              guardDetails?.mobile?.isNotEmpty == true ||
              hasLocation) ...[
            const Gap(Spacing.normal),
            const CommonDivider(paddingSize: Spacing.none),
            const Gap(Spacing.small + 2),
            Wrap(
              spacing: Spacing.medium,
              runSpacing: 8,
              children: [
                if (guardDetails?.email?.isNotEmpty == true)
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.email_outlined, size: 15, color: colorScheme.onPrimaryContainer),
                      const Gap(6),
                      ConstrainedBox(
                        constraints: const BoxConstraints(maxWidth: 160),
                        child: Text(
                          guardDetails!.email!,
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
                if (guardDetails?.mobile?.isNotEmpty == true)
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.phone_outlined, size: 15, color: colorScheme.onPrimaryContainer),
                      const Gap(6),
                      Text(
                        guardDetails!.mobile!,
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

  // ── 2. Quick Stats Grid Strip ──────────────────────────────────────────────
  Widget _buildQuickStatsStrip(
      BuildContext context, {
        required GuardResponseData? guardDetails,
        required String? siteName,
        required String? leavePolicy,
        required AppLocalizations localizations,
      }) {
    final colorScheme = context.colorScheme;
    final guard = guardDetails?.guard;

    final stats = [
      (
      icon: Icons.work_history_outlined,
      value: guard?.experience != null ? '${guard!.experience} Yrs' : '-',
      label: localizations.experience,
      ),
      (
      icon: Icons.storefront_rounded,
      value: siteName ?? '-',
      label: localizations.site,
      ),
      (
      icon: Icons.calendar_month_rounded,
      value: _formatWeekOffDays(context, guard?.weekOffDays, short: true) ?? '-',
      label: localizations.weekOff,
      ),
      (
      icon: Icons.policy_outlined,
      value: leavePolicy ?? '-',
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
                  (item) => Expanded(child: Padding(padding: const EdgeInsets.symmetric(horizontal: 4), child: _buildStatCard(context, item: item, colorScheme: colorScheme),),),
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
    required ({
      IconData icon,
      String label,
      String value,
    }) item,
    required ColorScheme colorScheme,
  }) {
    final displayValue = item.value;
    return Tooltip(
      message: '${item.label}: $displayValue',
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: () {
            ScaffoldMessenger.of(context).hideCurrentSnackBar();
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text('${item.label}: $displayValue'),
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

  // ── 3. Documents Card Section ──────────────────────────────────────────────
  Widget _buildDocumentsSection(
      BuildContext context, {
        required GuardResponseData? guardDetails,
        required AppLocalizations localizations,
        required List<String?>? filePathList,
      }) {
    final colorScheme = context.colorScheme;
    final guard = guardDetails?.guard;
    final guardDocuments = guardDetails?.guardDocuments;

    final hasPassport = guard?.passportNumber != null && guard!.passportNumber!.trim().isNotEmpty;
    final hasCivilId = guard?.civilId != null && guard!.civilId!.trim().isNotEmpty;
    final hasLicense = guard?.drivingLicence != null && guard!.drivingLicence!.trim().isNotEmpty;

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

        // Attachment File Grid if uploaded
        if (guardDocuments != null && guardDocuments.isNotEmpty) ...[
          const Gap(Spacing.medium),
          BuildFileGrid(
            onDocumentTap: (filePath) {
              context.push('${context.currentPath}/document-view', extra: filePath);
            },
            showRemoveImageButton: false,
            showUploadFileButton: false,
            onRemoveFile: (index) {},
            selectImageList: filePathList as List<dynamic>,
            onAddMoreDocuments: () {},
          ),
        ],
      ],
    );
  }

  // ── Reusable Section Card Widget ───────────────────────────────────────────
  Widget _buildSectionCard(
      BuildContext context, {
        required String title,
        required IconData icon,
        required List<Widget> children,
        String? actionText,
        VoidCallback? onActionPressed,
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
                if (actionText != null)
                  InkWell(
                    onTap: onActionPressed,
                    borderRadius: ShapeBorderRadius.small,
                    child: Text(
                      actionText,
                      style: context.textTheme.labelSmall?.copyWith(
                        color: colorScheme.primary,
                        fontWeight: FontWeight.bold,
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

  // ── Responsive Detail Grid Layout ──────────────────────────────────────────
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

  // ── Clean Detail Key-Value Item Tile (Side-by-Side without Inner Boxes) ─────
  Widget _buildDetailItem(
      BuildContext context, {
        required IconData icon,
        required String label,
        required String? value,
        String? actionLabel,
        VoidCallback? onAction,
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
              if (actionLabel != null && onAction != null) ...[
                const Gap(Spacing.xSmall),
                GestureDetector(
                  onTap: onAction,
                  child: Text(
                    actionLabel,
                    style: context.textTheme.bodyMedium?.copyWith(
                      color: colorScheme.primary,
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      decoration: TextDecoration.underline,
                      decorationColor: colorScheme.primary,
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }
}
