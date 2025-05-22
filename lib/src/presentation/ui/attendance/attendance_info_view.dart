import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/common_divider.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/attendance/logic/attendance_info_bloc.dart';
import 'package:security_saas/src/presentation/ui/attendance/widgets/widgets.dart';

class AttendanceInfoView extends StatelessWidget {
  const AttendanceInfoView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(create: (context) => AttendanceInfoBloc(), child: const _AttendanceInfoView());
  }
}

class _AttendanceInfoView extends StatefulWidget {
  const _AttendanceInfoView();

  @override
  State<_AttendanceInfoView> createState() => _AttendanceInfoViewState();
}

class _AttendanceInfoViewState extends State<_AttendanceInfoView> {
  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    return Scaffold(
      appBar: CustomAppBar(
        title: AppLocalizations.of(context).attendanceInfo,
        action: [
          IconButton(
            onPressed: () => context.push('${context.currentPath}/attendance'),
            icon: const SvgImageFromAsset(SvgIcons.icnInfo),
          ),
          const Gap(Spacing.small),
        ],
      ),
      body: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: PaddingValue.large,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(DateTime.now().toLocalString('d MMM EEEE')),
                  const Gap(Spacing.xSmall),
                  const Text('GENERAL(09:00 AM - 11:00 AM)'),
                  const Gap(Spacing.medium),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text('CLOCK IN', style: textTheme.labelMedium),
                      Text('CLOCK OUT', style: textTheme.labelMedium),
                    ],
                  ),
                  const Gap(Spacing.small),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text('10:02 AM', style: textTheme.bodyMedium?.copyWith(color: context.colorScheme.error)),
                      Text('MISSING', style: textTheme.bodyMedium?.copyWith(color: context.colorScheme.error)),
                    ],
                  ),
                ],
              ),
            ),
            const CommonDivider(paddingSize: Spacing.none),
            Padding(
              padding: const EdgeInsetsDirectional.only(start: Spacing.large, end: Spacing.large, top: Spacing.large),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('TIME LOGS'),
                  const Gap(Spacing.small),
                  Container(
                    decoration: BoxDecoration(
                      color: AppColors.greyColor.applyOpacity(0.2),
                      borderRadius: ShapeBorderRadius.xSmall,
                    ),
                    padding: PaddingValue.small,
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Row(
                          children: [
                            SvgImageFromAsset(SvgIcons.icnArrowDownLeft, color: StatusColor.of(context).success),
                            const Gap(Spacing.small),
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text('10:02:33 AM', style: textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w500)),
                                Text(
                                  'Surat, Gujarat',
                                  style: textTheme.bodySmall?.copyWith(color: colorScheme.onSecondary),
                                ),
                              ],
                            ),
                          ],
                        ),
                        Row(
                          children: [
                            GestureDetector(
                              onTap: () => showTimeLogDialog(context, DateTime.now()),
                              child: const SvgImageFromAsset(SvgIcons.icnLocation, height: 22),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const Gap(Spacing.xSmall),
                  Container(
                    decoration: BoxDecoration(
                      color: colorScheme.error.applyOpacity(0.1),
                      borderRadius: ShapeBorderRadius.xSmall,
                    ),
                    padding: PaddingValue.small,
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.start,
                      children: [
                        SvgImageFromAsset(SvgIcons.icnArrowUpRight, color: colorScheme.error),
                        const Gap(Spacing.small),
                        Text('OUT missing', style: textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w500)),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
