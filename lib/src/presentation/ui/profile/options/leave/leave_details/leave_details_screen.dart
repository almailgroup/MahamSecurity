import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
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
      child: const _LeaveDetailsScreen(),
    );
  }
}

class _LeaveDetailsScreen extends StatelessWidget {
  const _LeaveDetailsScreen();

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

          if (state.loadingHandler || data == null) {
            return const SizedBox.shrink(); // Or Shimmer if needed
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
                Text(
                  AppLocalizations.of(
                    context,
                  ).leaveRequestedOn('${data.createdAt?.toLocalString('yyyy-MM-dd, hh:mm a')}'),
                  style: context.textTheme.titleSmall?.copyWith(fontStyle: FontStyle.italic),
                ),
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
                              Text('$formattedDays day/s of ${data.leaveType?.name}', style: textTheme.labelMedium),
                            ],
                          ),
                        ],
                      ),
                      buildDetailsSection(context, data, filePathList),
                      StatusContainer(
                        status: data.status ?? LeaveRequestStatus.pending,
                        approverName: data.approvedBy?.name,
                        rejectionReason: data.rejectionReason,
                        approvedAt: data.approvedAt ?? '',
                      ),
                    ],
                  ),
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
          const Gap(Spacing.xSmall),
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
            '${localizations.approvedBy(approverName!.capitalize)} on ${DateTime.parse(approvedAt ?? '').toLocalString('yyyy-MM-dd, hh:mm a')}';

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

class DateBox extends StatelessWidget {
  const DateBox({super.key, required this.date, required this.colorScheme, required this.textTheme});

  final DateTime? date;
  final ColorScheme colorScheme;
  final TextTheme textTheme;

  @override
  Widget build(BuildContext context) {
    if (date == null) return const SizedBox.shrink();
    final dayNum = DateFormat.d().format(date!);
    final weekday = DateFormat.E().format(date!);
    final monthYear = DateFormat('MMM, yyyy').format(date!);

    return Container(
      width: 70,
      height: 80,
      decoration: BoxDecoration(border: Border.all(color: colorScheme.primary), borderRadius: BorderRadius.circular(9)),
      child: Column(
        children: [
          Container(
            width: double.infinity,
            decoration: BoxDecoration(
              color: colorScheme.primary,
              borderRadius: const BorderRadius.only(topLeft: Radius.circular(8), topRight: Radius.circular(8)),
            ),
            padding: const EdgeInsets.symmetric(vertical: 4),
            child: Center(child: Text(monthYear, style: textTheme.bodySmall?.copyWith(color: colorScheme.onPrimary))),
          ),
          const Gap(Spacing.xSmall),
          Text(dayNum, style: textTheme.titleLarge),
          Text(weekday, style: textTheme.labelSmall?.copyWith(color: colorScheme.onSurfaceVariant)),
        ],
      ),
    );
  }
}
