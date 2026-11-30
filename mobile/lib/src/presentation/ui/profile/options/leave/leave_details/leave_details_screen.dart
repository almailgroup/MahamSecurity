import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/company/widget/widget.dart' as company_widgets;
import 'package:security_saas/src/presentation/ui/profile/options/leave/leave_details/logic/leave_details_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/leave_details/logic/leave_details_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/leave_details/logic/leave_details_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/security/leave_balances/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/widgets/leave_approval_action_helper.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class LeaveDetailsScreen extends StatelessWidget {
  const LeaveDetailsScreen({super.key, required this.leaveId});

  final String leaveId;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => LeaveDetailsBloc(
        leaveRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      )..add(GetLeaveDetails(leaveId: leaveId)),
      child: _LeaveDetailsScreen(leaveId: leaveId),
    );
  }
}

class _LeaveDetailsScreen extends StatefulWidget {
  const _LeaveDetailsScreen({required this.leaveId});

  final String leaveId;

  @override
  State<_LeaveDetailsScreen> createState() => _LeaveDetailsScreenState();
}

class _LeaveDetailsScreenState extends State<_LeaveDetailsScreen> {
  bool _hasChanged = false;

  String formattedDate(String date, String timezone) {
    if (date.isEmpty) return '';
    final parsed = DateTime.tryParse(date);
    if (parsed == null) return '';
    return DateFormat('d MMM yyyy').format(parsed.toCompanyTimeZone(timezone));
  }

  String getAppliedByRole(int? appliedByType) {
    if (appliedByType == null) return 'Employee';
    final userType = UserType.values.firstWhereOrNull((element) => element.value == appliedByType);
    if (userType == null || userType == UserType.guard) return 'Employee';
    return userType.name;
  }

  Future<void> _onEditLeave(LeaveResponseData data) async {
    final currentPath = context.currentPath;
    final editPath = currentPath.endsWith('/leave-details')
        ? '${currentPath.substring(0, currentPath.length - 14)}/apply-leave'
        : '$currentPath/apply-leave';

    final currentUserId = context.read<UserProfileBloc>().state.data?.id;
    final result = await context.push(
      editPath,
      extra: data.copyWith(
        moduleType: FormActionType.edit.value,
        personalLeave: isPersonalSiteSupervisorLeave(
          userType: context.read<UserProfileBloc>().state.data?.userType,
          currentUserId: currentUserId,
          leave: data,
        ),
      ),
    );
    if (result == true && mounted) {
      setState(() {
        _hasChanged = true;
      });
      context.read<LeaveDetailsBloc>().add(GetLeaveDetails(leaveId: widget.leaveId));
    }
  }

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final localizations = context.localizations;
    final textTheme = context.textTheme;
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, result) {
        if (didPop) return;
        context.pop(_hasChanged);
      },
      child: BlocBuilder<LeaveDetailsBloc, LeaveDetailsState>(
        builder: (context, state) {
          final data = state.leaveDetails;
          final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
          final rolePermissionList = context.select<UserProfileBloc, List<String>>(
            (value) => value.state.rolePermissionList,
          );
          final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
          final isEmployee = userType == UserType.guard;
          final isOwnLeave = isPersonalSiteSupervisorLeave(
            userType: userType?.value,
            currentUserId: userData?.id,
            leave: data,
          );
          final isSupervisor = userType == UserType.companyRole;
          final canUpdateLeaveStatus =
              !isSupervisor || rolePermissionList.contains(RolePermissionEnum.leaveStatusUpdate.key);

          final showEmployeeCancel =
              data != null &&
              (isEmployee || isOwnLeave) &&
              LeaveApprovalActionHelper.canEmployeeCancel(data, timezone);
          final showEmployeeEdit =
              data != null &&
              ((isEmployee && LeaveApprovalActionHelper.canEmployeeEdit(data, timezone)) ||
                  (isOwnLeave && LeaveApprovalActionHelper.canOwnSiteSupervisorEdit(data, timezone)));
          final showCompanyEdit =
              data != null &&
              !isEmployee &&
              !isOwnLeave &&
              (data.status == LeaveRequestStatus.pending || data.status == LeaveRequestStatus.approved);
          final showApproveReject =
              data != null &&
              !isEmployee &&
              !isOwnLeave &&
              canUpdateLeaveStatus &&
              LeaveApprovalActionHelper.isActionable(leave: data, userType: userType);
          final showCompanyCancel =
              data != null &&
              !isEmployee &&
              LeaveApprovalActionHelper.canCancel(
                leave: data,
                userType: userType,
                permissions: rolePermissionList,
                timezone: timezone,
              );

          final showBottomActions = data != null && (showEmployeeCancel || showApproveReject || showCompanyCancel);

          return Scaffold(
            appBar: CustomAppBar(
              title: localizations.leaveRequest,
              onPressed: () => context.pop(_hasChanged),
              action: [
                if (data != null && (showEmployeeEdit || showCompanyEdit))
                  IconButton(
                    onPressed: () => _onEditLeave(data),
                    icon: Icon(Icons.edit_outlined, color: colorScheme.onPrimaryContainer),
                    tooltip: localizations.editLeave,
                  ),
              ],
            ),
            body: EmptyStateView<LeaveDetailsBloc>(
              loadingWidget: const LeaveDetailsShimmer(),
              onRetry: () => context.read<LeaveDetailsBloc>().add(GetLeaveDetails(leaveId: widget.leaveId)),
              placeholder: Builder(
                builder: (context) {
                  if (data == null) {
                    return SafeArea(
                      minimum: const EdgeInsets.all(Spacing.xLarge),
                      child: EmptyDataView(
                        icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                        title: localizations.noLeaveListFound,
                      ),
                    );
                  }

                  final filePathList = (data.document ?? data.documents)?.map((e) => e.fileUrl).toList() ?? [];
                  final leaveDates = data.leaveDate ?? [];
                  final startDate = leaveDates.isNotEmpty ? leaveDates.first.date : '';
                  final endDate = leaveDates.isNotEmpty ? leaveDates.last.date : '';
                  final start = formattedDate(startDate ?? '', timezone);
                  final end = formattedDate(endDate ?? '', timezone);
                  final createdInTimezone = data.createdAt?.toCompanyTimeZone(timezone);
                  final totalDays = data.totalDays;
                  final formattedDays = totalDays == totalDays?.roundToDouble()
                      ? totalDays?.toInt().toString()
                      : totalDays.toString();

                  final durationType = leaveDates.isNotEmpty ? leaveDates.first.durationType : null;
                  final mainLeaveOption = LeaveOptions.values.firstWhere(
                    (e) => e.value == durationType,
                    orElse: () => LeaveOptions.fullDay,
                  );

                  return SingleChildScrollView(
                    padding: const EdgeInsets.all(Spacing.normal),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        // Section 1: User Information
                        if (data.userId != null) ...[
                          _ProfileSectionCard(
                            icon: Icons.person_outline_rounded,
                            title: localizations.userInformation,
                            child: Column(
                              children: [
                                _ProfileDetailRow(
                                  icon: Icons.person_outline_rounded,
                                  label: localizations.userNameLabel,
                                  child: Text(
                                    data.userId?.name ?? '-',
                                    style: textTheme.bodyLarge?.copyWith(
                                      fontWeight: FontWeight.w700,
                                      color: colorScheme.onPrimaryContainer,
                                    ),
                                  ),
                                ),
                                Divider(color: colorScheme.onPrimaryContainer.applyOpacity(0.06), height: 16),
                                _ProfileDetailRow(
                                  icon: Icons.email_outlined,
                                  label: localizations.userEmailLabel,
                                  child: Text(
                                    data.userId?.email ?? '-',
                                    style: textTheme.bodyMedium?.copyWith(
                                      fontWeight: FontWeight.w500,
                                      color: colorScheme.onPrimaryContainer,
                                    ),
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const Gap(Spacing.normal),
                        ],

                        // Section 2: Leave Information
                        _ProfileSectionCard(
                          icon: Icons.calendar_month_outlined,
                          title: localizations.leaveInformation,
                          child: Column(
                            children: [
                              // Row 1: LEAVE STATUS
                              _ProfileDetailRow(
                                icon: Icons.show_chart_rounded,
                                label: localizations.leaveStatusLabel,
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    StatusContainer(status: data.status ?? LeaveRequestStatus.pending),
                                    if (!LeaveApprovalActionHelper.isLeaveCancelled(data)) ...[
                                      const Gap(6),
                                      Text(
                                        '${localizations.siteApproval}: ${data.siteStatus?.getLocalizedValue() ?? localizations.pending}',
                                        style: textTheme.labelSmall?.copyWith(
                                          color: colorScheme.onPrimaryContainer.applyOpacity(0.65),
                                          fontSize: 11,
                                        ),
                                      ),
                                      const Gap(2),
                                      Text(
                                        '${localizations.companyApproval}: ${data.companyStatus?.getLocalizedValue() ?? localizations.pending}',
                                        style: textTheme.labelSmall?.copyWith(
                                          color: colorScheme.onPrimaryContainer.applyOpacity(0.65),
                                          fontSize: 11,
                                        ),
                                      ),
                                    ],
                                  ],
                                ),
                              ),
                              if ((data.siteName?.trim().isNotEmpty ?? false)) ...[
                                Divider(color: colorScheme.onPrimaryContainer.applyOpacity(0.06), height: 16),
                                _ProfileDetailRow(
                                  icon: Icons.location_on_outlined,
                                  label: localizations.siteName,
                                  child: Text(
                                    data.siteName!.trim(),
                                    style: textTheme.bodyLarge?.copyWith(
                                      fontWeight: FontWeight.w700,
                                      color: colorScheme.onPrimaryContainer,
                                    ),
                                  ),
                                ),
                              ],
                              Divider(color: colorScheme.onPrimaryContainer.applyOpacity(0.06), height: 16),

                              // Row 2: LEAVE TYPE
                              _ProfileDetailRow(
                                icon: Icons.description_outlined,
                                label: localizations.leaveTypeLabel,
                                child: Wrap(
                                  crossAxisAlignment: WrapCrossAlignment.center,
                                  spacing: 6,
                                  runSpacing: 4,
                                  children: [
                                    Text(
                                      () {
                                        final leaveName = data.leaveName?.trim();
                                        if (leaveName != null && leaveName.isNotEmpty) return leaveName;
                                        return data.leaveType?.getLocalizedValue() ?? '-';
                                      }(),
                                      style: textTheme.bodyLarge?.copyWith(
                                        fontWeight: FontWeight.w700,
                                        color: colorScheme.onPrimaryContainer,
                                      ),
                                    ),
                                    if (data.leaveCode != null && data.leaveCode!.isNotEmpty)
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                        decoration: BoxDecoration(
                                          color: colorScheme.primary.applyOpacity(0.12),
                                          borderRadius: BorderRadius.circular(6),
                                        ),
                                        child: Text(
                                          data.leaveCode!,
                                          style: textTheme.labelSmall?.copyWith(
                                            color: colorScheme.primary,
                                            fontWeight: FontWeight.w800,
                                            fontSize: 11,
                                          ),
                                        ),
                                      ),
                                  ],
                                ),
                              ),
                              Divider(color: colorScheme.onPrimaryContainer.applyOpacity(0.06), height: 16),

                              // Row 3: APPLIED BY & APPLIED BY ROLE
                              Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Expanded(
                                    child: _ProfileDetailRow(
                                      icon: Icons.person_outline_rounded,
                                      label: localizations.appliedByLabel,
                                      child: Text(
                                        data.appliedBy?.name ?? data.userId?.name ?? '-',
                                        style: textTheme.bodyMedium?.copyWith(
                                          fontWeight: FontWeight.w700,
                                          color: colorScheme.onPrimaryContainer,
                                        ),
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                      ),
                                    ),
                                  ),
                                  const Gap(12),
                                  Expanded(
                                    child: _ProfileDetailRow(
                                      icon: Icons.badge_outlined,
                                      label: localizations.appliedByRoleLabel,
                                      child: Text(
                                        getAppliedByRole(data.appliedByType),
                                        style: textTheme.bodyMedium?.copyWith(
                                          fontWeight: FontWeight.w700,
                                          color: colorScheme.onPrimaryContainer,
                                        ),
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                              Divider(color: colorScheme.onPrimaryContainer.applyOpacity(0.06), height: 16),

                              // Row 4: DURATION & TOTAL DAYS
                              Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Expanded(
                                    child: _ProfileDetailRow(
                                      icon: Icons.access_time_rounded,
                                      label: localizations.durationLabel,
                                      child: Text(
                                        mainLeaveOption.getLocalizedValue(),
                                        style: textTheme.bodyMedium?.copyWith(
                                          fontWeight: FontWeight.w700,
                                          color: colorScheme.onPrimaryContainer,
                                        ),
                                      ),
                                    ),
                                  ),
                                  const Gap(12),
                                  Expanded(
                                    child: _ProfileDetailRow(
                                      icon: Icons.calendar_today_rounded,
                                      label: localizations.totalDaysLabel,
                                      child: Text(
                                        '$formattedDays ${localizations.days}',
                                        style: textTheme.bodyMedium?.copyWith(
                                          fontWeight: FontWeight.w800,
                                          color: context.theme.extension<StatusColor>()?.success ?? AppColors.green,
                                        ),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                              Divider(color: colorScheme.onPrimaryContainer.applyOpacity(0.06), height: 16),

                              // Row 5: APPLIED ON & LEAVE DATE
                              Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Expanded(
                                    child: _ProfileDetailRow(
                                      icon: Icons.schedule_rounded,
                                      label: localizations.appliedOnLabel,
                                      child: Text(
                                        createdInTimezone != null
                                            ? DateFormat('d MMM yyyy').format(createdInTimezone)
                                            : '-',
                                        style: textTheme.bodyMedium?.copyWith(
                                          fontWeight: FontWeight.w700,
                                          color: colorScheme.onPrimaryContainer,
                                        ),
                                      ),
                                    ),
                                  ),
                                  const Gap(12),
                                  Expanded(
                                    child: _ProfileDetailRow(
                                      icon: Icons.event_rounded,
                                      label: localizations.leaveDateLabel,
                                      child: Wrap(
                                        crossAxisAlignment: WrapCrossAlignment.center,
                                        spacing: 6,
                                        runSpacing: 4,
                                        children: [
                                          Text(
                                            (start.isEmpty && end.isEmpty)
                                                ? '-'
                                                : (start == end)
                                                ? start
                                                : '$start - $end',
                                            style: textTheme.bodyMedium?.copyWith(
                                              fontWeight: FontWeight.w700,
                                              color: colorScheme.onPrimaryContainer,
                                            ),
                                          ),
                                          Container(
                                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                            decoration: BoxDecoration(
                                              color: colorScheme.surfaceContainerHighest,
                                              borderRadius: BorderRadius.circular(6),
                                            ),
                                            child: Text(
                                              mainLeaveOption.getLocalizedValue(),
                                              style: textTheme.labelSmall?.copyWith(
                                                color: colorScheme.onPrimaryContainer.applyOpacity(0.7),
                                                fontWeight: FontWeight.w600,
                                                fontSize: 10,
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                        const Gap(Spacing.normal),

                        // Section 3: Leave Reason
                        _ProfileSectionCard(
                          icon: Icons.article_outlined,
                          title: localizations.leaveReasonHeader,
                          child: Text(
                            (data.reason == null || data.reason!.trim().isEmpty) ? '-' : data.reason!,
                            style: textTheme.bodyMedium?.copyWith(color: colorScheme.onPrimaryContainer, height: 1.4),
                          ),
                        ),
                        const Gap(Spacing.normal),

                        // Section 4: Attachments (if available)
                        if (filePathList.isNotEmpty) ...[
                          _ProfileSectionCard(
                            icon: Icons.attach_file_rounded,
                            title: localizations.uploadedDocuments,
                            child: BuildFileGrid(
                              onDocumentTap: (filePath) =>
                                  context.push('${context.currentPath}/document-view', extra: filePath),
                              onRemoveFile: (_) {},
                              selectImageList: filePathList,
                              showUploadFileButton: false,
                              showRemoveImageButton: false,
                              onAddMoreDocuments: () {},
                            ),
                          ),
                          const Gap(Spacing.normal),
                        ],

                        // Section 5: Activity
                        _ProfileSectionCard(
                          icon: Icons.history_rounded,
                          title: localizations.activity,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              TimelineTile(
                                isLast: false,
                                status: data.status ?? LeaveRequestStatus.pending,
                                approverName: data.approvedBy?.name,
                                desc: (data.rejectionReason ?? '').isNotEmpty ? data.rejectionReason : null,
                                rejectionReason: data.rejectionReason,
                                approvedAt: data.approvedAt ?? '',
                                color: data.status == LeaveRequestStatus.rejected ? colorScheme.error : null,
                              ),
                              TimelineTile(
                                title: localizations.leaveRequestRaised,
                                isLast: true,
                                desc: DateFormat(
                                  'dd MMM yyyy, hh:mm a',
                                ).format((data.createdAt ?? DateTime.now()).toCompanyTimeZone(timezone)),
                                status: data.status ?? LeaveRequestStatus.pending,
                                approverName: data.approvedBy?.name,
                                rejectionReason: data.rejectionReason,
                                approvedAt: data.approvedAt ?? '',
                              ),
                            ],
                          ),
                        ),
                        const Gap(Spacing.large),
                      ],
                    ),
                  );
                },
              ),
            ),
            bottomNavigationBar: showBottomActions
                ? Container(
                    padding: EdgeInsets.only(
                      left: Spacing.normal,
                      right: Spacing.normal,
                      top: Spacing.small,
                      bottom: MediaQuery.of(context).padding.bottom + Spacing.small,
                    ),
                    decoration: BoxDecoration(
                      color: colorScheme.surface,
                      border: Border(top: BorderSide(color: colorScheme.onPrimaryContainer.applyOpacity(0.12))),
                    ),
                    child: showEmployeeCancel
                        ? SizedBox(
                            width: double.infinity,
                            child: ElevatedButton.icon(
                              onPressed: () {
                                onCancelLeave(
                                  context,
                                  onTap: () {
                                    context.pop();
                                    context.read<LeaveDetailsBloc>().add(
                                      CancelLeave(
                                        leaveId: widget.leaveId,
                                        onSuccess: () {
                                          if (mounted) {
                                            setState(() {
                                              _hasChanged = true;
                                            });
                                            showSuccessMessage(
                                              context: context,
                                              content: localizations.leaveCancelledSuccessfully,
                                            );
                                          }
                                        },
                                      ),
                                    );
                                  },
                                );
                              },
                              icon: const Icon(Icons.close_rounded, size: 18),
                              label: Text(
                                localizations.cancelLeave,
                                style: const TextStyle(fontWeight: FontWeight.w700),
                              ),
                              style: ElevatedButton.styleFrom(
                                backgroundColor: colorScheme.error,
                                foregroundColor: colorScheme.onError,
                                elevation: 0,
                                padding: const EdgeInsets.symmetric(vertical: 14),
                                shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.medium),
                              ),
                            ),
                          )
                        : Row(
                            spacing: Spacing.medium,
                            children: [
                              if (showCompanyCancel)
                                Expanded(
                                  child: ElevatedButton.icon(
                                    onPressed: () {
                                      onCancelLeave(
                                        context,
                                        onTap: () {
                                          context.pop();
                                          context.read<LeaveDetailsBloc>().add(
                                            CancelLeave(
                                              leaveId: widget.leaveId,
                                              onSuccess: () {
                                                if (mounted) {
                                                  setState(() {
                                                    _hasChanged = true;
                                                  });
                                                  showSuccessMessage(
                                                    context: context,
                                                    content: localizations.leaveCancelledSuccessfully,
                                                  );
                                                }
                                              },
                                            ),
                                          );
                                        },
                                      );
                                    },
                                    icon: const Icon(Icons.close_rounded, size: 18),
                                    label: Text(
                                      localizations.cancelLeave,
                                      style: const TextStyle(fontWeight: FontWeight.w700),
                                    ),
                                    style: ElevatedButton.styleFrom(
                                      backgroundColor: colorScheme.error,
                                      foregroundColor: colorScheme.onError,
                                      elevation: 0,
                                      padding: const EdgeInsets.symmetric(vertical: 14),
                                      shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.medium),
                                    ),
                                  ),
                                ),
                              if (showApproveReject) ...[
                                Expanded(
                                  child: ElevatedButton(
                                    onPressed: () {
                                      final rejectReasonController = TextEditingController();
                                      company_widgets.onRejectLeave(
                                        context,
                                        onTap: () {
                                          if (rejectReasonController.text.isEmpty) {
                                            showErrorMessage(
                                              context: context,
                                              content: localizations.rejectReasonCannotBeEmpty,
                                            );
                                          } else {
                                            context.pop();
                                            context.read<LeaveDetailsBloc>().add(
                                              RejectLeave(
                                                leaveId: widget.leaveId,
                                                reason: rejectReasonController.text.trim(),
                                                actorType: userType,
                                                onSuccess: () {
                                                  if (mounted) {
                                                    setState(() {
                                                      _hasChanged = true;
                                                    });
                                                    showSuccessMessage(
                                                      context: context,
                                                      content: localizations.leaveRejectedSuccessfully,
                                                    );
                                                  }
                                                },
                                              ),
                                            );
                                          }
                                        },
                                        reasonTextField: InputFieldDecoration(
                                          labelText: localizations.rejectReason,
                                          child: CommonTextField(
                                            controller: rejectReasonController,
                                            textInputAction: TextInputAction.done,
                                          ),
                                        ),
                                      );
                                    },
                                    style: ElevatedButton.styleFrom(
                                      backgroundColor: colorScheme.error,
                                      foregroundColor: colorScheme.onError,
                                      elevation: 0,
                                      padding: const EdgeInsets.symmetric(vertical: 14),
                                      shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.medium),
                                    ),
                                    child: Text(
                                      localizations.reject,
                                      style: const TextStyle(fontWeight: FontWeight.w700),
                                    ),
                                  ),
                                ),
                                Expanded(
                                  child: ElevatedButton(
                                    onPressed: () {
                                      company_widgets.onApproveLeave(
                                        context,
                                        onTap: () {
                                          context.pop();
                                          context.read<LeaveDetailsBloc>().add(
                                            ApproveLeave(
                                              leaveId: widget.leaveId,
                                              actorType: userType,
                                              onSuccess: () {
                                                if (mounted) {
                                                  setState(() {
                                                    _hasChanged = true;
                                                  });
                                                  showSuccessMessage(
                                                    context: context,
                                                    content: localizations.leaveApprovedSuccessfully,
                                                  );
                                                }
                                              },
                                            ),
                                          );
                                        },
                                      );
                                    },
                                    style: ElevatedButton.styleFrom(
                                      backgroundColor:
                                          context.theme.extension<StatusColor>()?.success ?? AppColors.green,
                                      foregroundColor: Colors.white,
                                      elevation: 0,
                                      padding: const EdgeInsets.symmetric(vertical: 14),
                                      shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.medium),
                                    ),
                                    child: Text(
                                      localizations.approve,
                                      style: const TextStyle(fontWeight: FontWeight.w700),
                                    ),
                                  ),
                                ),
                              ],
                            ],
                          ),
                  )
                : null,
          );
        },
      ),
    );
  }
}

class LeaveDetailsShimmer extends StatelessWidget {
  const LeaveDetailsShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return const SingleChildScrollView(
      padding: EdgeInsets.all(Spacing.normal),
      child: Column(
        spacing: Spacing.normal,
        children: [
          _ProfileSectionCardShimmer(rowCount: 2),
          _ProfileSectionCardShimmer(rowCount: 4),
          _ProfileSectionCardShimmer(rowCount: 2),
        ],
      ),
    );
  }
}

class _ProfileSectionCardShimmer extends StatelessWidget {
  final int rowCount;

  const _ProfileSectionCardShimmer({required this.rowCount});

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;

    return Container(
      decoration: BoxDecoration(
        color: colorScheme.surfaceContainerHighest.applyOpacity(0.7),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: colorScheme.onPrimaryContainer.applyOpacity(0.3), width: 1),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            decoration: BoxDecoration(
              color: colorScheme.surfaceContainerHighest.applyOpacity(0.4),
              borderRadius: const BorderRadius.vertical(top: Radius.circular(15)),
              border: Border(bottom: BorderSide(color: colorScheme.onPrimaryContainer.applyOpacity(0.08))),
            ),
            child: const Row(children: [IconShimmer(size: 18, radius: 4), Gap(8), TextShimmer(width: 120)]),
          ),
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              children: List.generate(rowCount, (index) {
                return Column(
                  children: [
                    if (index > 0) Divider(color: colorScheme.onPrimaryContainer.applyOpacity(0.06), height: 16),
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 4),
                      child: Row(
                        children: [
                          IconShimmer(size: 32),
                          Gap(12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              spacing: Spacing.xSmall,
                              children: [TextShimmer(width: 80), TextShimmer(width: 140)],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                );
              }),
            ),
          ),
        ],
      ),
    );
  }
}

class TimelineTile extends StatelessWidget {
  final String? title;
  final String? desc;
  final bool isLast;
  final LeaveRequestStatus status;
  final String? approverName;
  final String? approvedAt;
  final String? rejectionReason;
  final Color? color;

  const TimelineTile({
    super.key,
    this.title,
    this.desc,
    this.isLast = false,
    required this.status,
    this.approverName,
    this.approvedAt,
    this.rejectionReason,
    this.color,
  });

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();

    final statusTheme = context.theme.extension<StatusColor>();
    Color nodeColor = context.colorScheme.primary;
    IconData nodeIcon = Icons.radio_button_checked_rounded;

    switch (status) {
      case LeaveRequestStatus.approved:
        nodeColor = statusTheme?.success ?? const Color(0xFF00AA73);
        nodeIcon = Icons.check_circle_rounded;
        break;
      case LeaveRequestStatus.rejected:
        nodeColor = context.colorScheme.error;
        nodeIcon = Icons.cancel_rounded;
        break;
      case LeaveRequestStatus.pending:
        nodeColor = statusTheme?.pending ?? const Color(0xFFF5AF19);
        nodeIcon = Icons.access_time_filled_rounded;
        break;
      case LeaveRequestStatus.cancelled:
        nodeColor = statusTheme?.inProgress ?? const Color(0xFFFF6B00);
        nodeIcon = Icons.remove_circle_rounded;
        break;
      case LeaveRequestStatus.all:
        throw UnimplementedError();
    }

    String resolvedTitle = title ?? '';
    String resolvedDesc = desc ?? '';

    if (title == null) {
      switch (status) {
        case LeaveRequestStatus.approved:
          resolvedTitle = localizations.approved.capitalize;
          final formattedTime = !approvedAt.isNullOrEmpty
              ? DateFormat('dd MMM yyyy, hh:mm a').format(DateTime.parse(approvedAt!).toCompanyTimeZone(timezone))
              : '';
          if (!approverName.isNullOrEmpty) {
            resolvedDesc = formattedTime.isNotEmpty
                ? '${localizations.approvedBy(approverName!.capitalize)} on $formattedTime'
                : localizations.approvedBy(approverName!.capitalize);
          } else {
            resolvedDesc = formattedTime;
          }
          break;
        case LeaveRequestStatus.rejected:
          resolvedTitle = localizations.rejected.capitalize;
          final reasonStr = !rejectionReason.isNullOrEmpty ? ': $rejectionReason' : '';
          resolvedDesc = !approverName.isNullOrEmpty
              ? '${localizations.rejectedBy(approverName!.capitalize)}$reasonStr'
              : '${localizations.leaveRequestRejectedDesc}$reasonStr';
          break;
        case LeaveRequestStatus.pending:
          resolvedTitle = localizations.pendingApproval;
          resolvedDesc = localizations.awaitingReviewDesc;
          break;
        case LeaveRequestStatus.cancelled:
          resolvedTitle = localizations.cancelled;
          resolvedDesc = localizations.leaveRequestCancelledDesc;
          break;
        case LeaveRequestStatus.all:
          throw UnimplementedError();
      }
    }

    final activeColor = color ?? nodeColor;

    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Column(
            children: [
              Container(
                height: 32,
                width: 32,
                decoration: BoxDecoration(
                  color: activeColor.applyOpacity(0.08),
                  shape: BoxShape.circle,
                  border: Border.all(color: context.colorScheme.onPrimaryContainer.applyOpacity(0.2), width: 1.5),
                ),
                child: Center(child: Icon(nodeIcon, size: 16, color: activeColor)),
              ),
              if (!isLast)
                Expanded(
                  child: Container(
                    width: 2,
                    margin: const EdgeInsets.symmetric(vertical: 4),
                    color: context.colorScheme.onPrimaryContainer,
                  ),
                ),
            ],
          ),
          const Gap(Spacing.normal),
          Expanded(
            child: Padding(
              padding: EdgeInsets.only(top: 4, bottom: isLast ? Spacing.small : Spacing.large),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    resolvedTitle,
                    style: context.textTheme.titleSmall?.copyWith(
                      fontWeight: FontWeight.w700,
                      color: context.colorScheme.onPrimaryContainer,
                    ),
                  ),
                  if (resolvedDesc.isNotEmpty) ...[
                    const Gap(4),
                    Text(
                      resolvedDesc,
                      style: context.textTheme.bodySmall?.copyWith(
                        color: color ?? context.colorScheme.onPrimaryContainer.applyOpacity(0.7),
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ProfileSectionCard extends StatelessWidget {
  final IconData icon;
  final String title;
  final Widget child;

  const _ProfileSectionCard({required this.icon, required this.title, required this.child});

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;

    return CommonCard(
      padding: EdgeInsets.zero,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            decoration: BoxDecoration(
              color: colorScheme.surfaceContainerHighest.applyOpacity(0.4),
              border: Border(bottom: BorderSide(color: colorScheme.onPrimaryContainer.applyOpacity(0.08))),
            ),
            child: Row(
              children: [
                Icon(icon, size: 18, color: colorScheme.onPrimaryContainer),
                const Gap(8),
                Text(
                  title,
                  style: textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w700,
                    color: colorScheme.onPrimaryContainer,
                  ),
                ),
              ],
            ),
          ),
          Padding(padding: const EdgeInsets.all(16), child: child),
        ],
      ),
    );
  }
}

class _ProfileDetailRow extends StatelessWidget {
  final IconData icon;
  final String label;
  final Widget child;

  const _ProfileDetailRow({required this.icon, required this.label, required this.child});

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(color: colorScheme.onPrimaryContainer.applyOpacity(0.06), shape: BoxShape.circle),
            child: Icon(icon, size: 16, color: colorScheme.onPrimaryContainer),
          ),
          const Gap(12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label.toUpperCase(),
                  style: textTheme.labelSmall?.copyWith(
                    color: colorScheme.onPrimaryContainer.applyOpacity(0.6),
                    fontWeight: FontWeight.w700,
                    fontSize: 10,
                    letterSpacing: 0.5,
                  ),
                ),
                const Gap(4),
                child,
              ],
            ),
          ),
        ],
      ),
    );
  }
}
