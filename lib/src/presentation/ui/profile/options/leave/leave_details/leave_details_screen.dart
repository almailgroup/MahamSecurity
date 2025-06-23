import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/leave_details/logic/leave_details_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/leave_details/logic/leave_details_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/leave_details/logic/leave_details_state.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class LeaveDetailsScreen extends StatelessWidget {
  const LeaveDetailsScreen({super.key, required this.leaveId});

  final String leaveId;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => LeaveDetailsBloc(
            leaveRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          )..add(GetLeaveDetails(leaveId: leaveId)),
      child: _LeaveDetailsScreen(leaveId: leaveId),
    );
  }
}

class _LeaveDetailsScreen extends StatelessWidget {
  const _LeaveDetailsScreen({required this.leaveId});

  final String leaveId;

  String formattedDate(String date) {
    if (date.isEmpty) return '';
    final parsed = DateTime.tryParse(date);
    if (parsed == null) return '';
    return DateFormat('MMMM d, yyyy').format(parsed.toLocal());
  }

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final localizations = context.localizations;
    final textTheme = context.textTheme;

    return Scaffold(
      appBar: CustomAppBar(title: localizations.leaveRequest),
      body: BlocBuilder<LeaveDetailsBloc, LeaveDetailsState>(
        builder: (context, state) {
          final data = state.leaveDetails;
          if (state.loading) {
            return const SizedBox.shrink();
          }
          if (data == null) {
            return SafeArea(
              child: EmptyStateView<LeaveDetailsBloc>(
                loadingWidget: const LoadingIndicator(),
                onRetry: () => context.read<LeaveDetailsBloc>().add(GetLeaveDetails(leaveId: leaveId)),
                placeholder: SafeArea(
                  minimum: const EdgeInsets.all(Spacing.xLarge),
                  child: EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                    title: localizations.noInstructionText,
                    description: localizations.addInstructionText,
                  ),
                ),
              ),
            );
          }

          final filePathList = data.document?.map((e) => e.fileUrl).toList() ?? [];
          final leaveDates = data.leaveDate ?? [];
          final startDate = leaveDates.isNotEmpty ? leaveDates.first.date : '';
          final endDate = leaveDates.isNotEmpty ? leaveDates.last.date : '';
          final start = formattedDate(startDate ?? '');
          final end = formattedDate(endDate ?? '');

          final totalDays = data.totalDays;
          final formattedDays =
              totalDays == totalDays?.roundToDouble() ? totalDays?.toInt().toString() : totalDays.toString();

          return Padding(
            padding: PaddingValue.normal,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: Spacing.small,
              children: [
                Text(localizations.leaveDetails, style: textTheme.titleMedium),
                CommonCard(
                  padding: PaddingValue.normal,
                  child: Column(
                    spacing: Spacing.normal,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        spacing: Spacing.medium,
                        crossAxisAlignment: CrossAxisAlignment.center,
                        children: [
                          CircleAvatar(
                            radius: 16,
                            child: SvgImageFromAsset.square(SvgIcons.calendar, size: 18, color: colorScheme.surface),
                          ),

                          Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                (start == end) ? start : '$start - $end',
                                style: textTheme.titleMedium?.copyWith(fontSize: 14),
                              ),

                              Text(
                                '$formattedDays ${AppLocalizations.of(context).daysOf} ${data.leaveType?.name}',
                                style: textTheme.labelMedium,
                              ),
                            ],
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                const Gap(Spacing.xSmall),
                buildDetailsSection(context, data, filePathList),
                const Gap(Spacing.xSmall),
                Text(localizations.activity, style: context.textTheme.titleMedium),
                TimelineTile(
                  isLast: false,
                  status: data.status ?? LeaveRequestStatus.pending,
                  approverName: data.approvedBy?.name,
                  rejectionReason: data.rejectionReason,
                  approvedAt: data.approvedAt ?? '',
                ),
                TimelineTile(
                  title: localizations.leaveRequestRaised,
                  isLast: true,
                  desc: (data.createdAt ?? DateTime.now()).toLocalString('yyyy-MM-dd, hh:mm a'),
                  status: data.status ?? LeaveRequestStatus.pending,
                  approverName: data.approvedBy?.name,
                  rejectionReason: data.rejectionReason,
                  approvedAt: data.approvedAt ?? '',
                ),
              ],
            ),
          );
        },
      ),
    );
  }

  Widget buildDetailsSection(BuildContext context, LeaveResponseData data, List<dynamic> filePathList) {
    final textTheme = context.textTheme;
    final localizations = context.localizations;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _labelWithValue(localizations.reason, data.reason, textTheme),
        if (filePathList.isNotEmpty) ...[
          Text(localizations.uploadedDocuments, style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
          const Gap(Spacing.xMedium),
          BuildFileGrid(
            onDocumentTap: (filePath) {
              context.push('${context.currentPath}/document-view', extra: filePath);
            },
            onRemoveFile: (_) {},
            selectImageList: filePathList,
            showUploadFileButton: false,
            showRemoveImageButton: false,
            onAddMoreDocuments: () {},
          ),
        ],
      ],
    );
  }

  Widget _labelWithValue(String label, String? value, TextTheme textTheme) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
        Text(value ?? ''),
        const Gap(Spacing.small),
      ],
    );
  }
}

class StatusContainer extends StatelessWidget {
  final LeaveRequestStatus status;
  final String? approverName;
  final String? approvedAt;
  final String? rejectionReason;

  const StatusContainer({super.key, required this.status, this.approverName, this.approvedAt, this.rejectionReason});

  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    final localizations = context.localizations;

    late final IconData icon;
    late final Color iconBgColor;
    late String displayText;

    switch (status) {
      case LeaveRequestStatus.approved:
        icon = Icons.check_circle_outline;
        iconBgColor = AppColors.green;
        displayText =
            !approverName.isNullOrEmpty && !approvedAt.isNullOrEmpty
                ? '${localizations.approvedBy(approverName!.capitalize)} on ${DateTime.parse(approvedAt ?? '').toLocalString('yyyy-MM-dd, hh:mm a')}'
                : AppLocalizations.of(context).approved;

        break;
      case LeaveRequestStatus.rejected:
        icon = Icons.cancel_outlined;
        iconBgColor = colorScheme.error;
        displayText = localizations.rejectionReasonDetail(rejectionReason!);

        break;
      case LeaveRequestStatus.pending:
        icon = Icons.schedule;
        iconBgColor = colorScheme.primary;
        displayText = localizations.pending;
        break;
      case LeaveRequestStatus.cancelled:
        icon = Icons.cancel_outlined;
        iconBgColor = AppColors.orange;
        displayText = localizations.cancelledLeave;
        break;
    }

    return Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Icon(icon, color: iconBgColor, size: 20),
        const SizedBox(width: 12),
        Expanded(child: Text(displayText, style: textTheme.titleSmall?.copyWith(color: iconBgColor))),
      ],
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

  const TimelineTile({
    super.key,
    this.title,
    this.desc,
    this.isLast = false,
    required this.status,
    this.approverName,
    this.approvedAt,
    this.rejectionReason,
  });

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    late String displayText;

    switch (status) {
      case LeaveRequestStatus.approved:
        displayText =
            !approvedAt.isNullOrEmpty && !approverName.isNullOrEmpty
                ? '${localizations.approvedBy(approverName!.capitalize)} on ${DateTime.parse(approvedAt ?? '').toLocalString('yyyy-MM-dd, hh:mm a')}'
                : AppLocalizations.of(context).approved;

        break;
      case LeaveRequestStatus.rejected:
        displayText = localizations.leaveRequestRejected;

        break;
      case LeaveRequestStatus.pending:
        displayText = localizations.pending;
        break;
      case LeaveRequestStatus.cancelled:
        displayText = localizations.leaveRequestCancelled;
        break;
    }
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              height: 38,
              width: 38,
              decoration: BoxDecoration(color: context.colorScheme.primary.applyOpacity(0.4), shape: BoxShape.circle),
              child: Center(
                child: Container(
                  height: 17,
                  width: 17,
                  decoration: BoxDecoration(color: context.colorScheme.surface, shape: BoxShape.circle),
                  child: Center(
                    child: Container(
                      height: 8,
                      width: 8,
                      decoration: BoxDecoration(color: context.colorScheme.primary, shape: BoxShape.circle),
                    ),
                  ),
                ),
              ),
            ),
            const Gap(Spacing.small),
            if (!isLast) Container(height: 40, width: 2, color: context.colorScheme.primary),
          ],
        ),
        const Gap(Spacing.medium),
        Expanded(
          child: Padding(
            padding: const EdgeInsets.only(top: Spacing.xMedium),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title ?? displayText, style: context.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
                const Gap(Spacing.xSmall),
                Text(desc ?? '', style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.onSecondary)),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class TimelineStep {
  final String title;

  final bool isActive;
  final String date;

  TimelineStep(this.title, {this.isActive = false, this.date = ''});
}
