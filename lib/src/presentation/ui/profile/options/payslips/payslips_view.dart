import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/payslips/logic/payslips_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/payslips/payslips_details/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

class PayrollScreen extends StatelessWidget {
  const PayrollScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(create: (_) => PayslipsBloc(), child: const _PayrollView());
  }
}

class _PayrollView extends StatefulWidget {
  const _PayrollView();

  @override
  State<_PayrollView> createState() => _PayrollViewState();
}

class _PayrollViewState extends State<_PayrollView> {
  late DateTime? joinDate;
  late int selectedYear;

  @override
  void initState() {
    super.initState();
    final userData = context.read<UserProfileBloc>().state.data;
    joinDate = _resolveJoinDate(userData);
    selectedYear = DateTime.now().year;
  }

  @override
  Widget build(BuildContext context) {
    final localization = context.localizations;

    return Scaffold(
      appBar: CustomAppBar(title: localization.payslips),
      floatingActionButtonLocation: FloatingActionButtonLocation.centerDocked,
      body: SafeArea(
        child: Scrollbar(
          child: CustomScrollView(
            slivers: [_commonGap(), _buildCurrentYearTitle(context), _commonGap(), _buildMonthList(context)],
          ),
        ),
      ),
    );
  }

  Widget _commonGap() => const SliverGap(Spacing.large);

  Widget _buildCurrentYearTitle(BuildContext context) {
    final localization = context.localizations;
    final textTheme = context.textTheme;

    return SliverToBoxAdapter(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
        child: InkWell(
          onTap: () => _showYearBottomSheet(context),
          child: Row(
            children: [
              Text('${localization.payslipsFor} $selectedYear', style: textTheme.titleLarge),
              const Gap(Spacing.xSmall),
              SvgImageFromAsset(SvgIcons.icnArrowDown, color: context.colorScheme.onSurface),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildMonthList(BuildContext context) {
    final months = getAvailableMonths(joinDate, selectedYear);
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);

    return SliverList(
      delegate: SliverChildBuilderDelegate((context, index) {
        final month = months[index];
        return Column(
          children: [
            const Gap(Spacing.xSmall),
            ListTile(
              trailing: SvgImageFromAsset.square(
                SvgIcons.icnArrowRight,
                size: 18,
                color: context.colorScheme.onSurface,
              ),
              leading: const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnPay),
              title: Text(month.getLocalizedValue(), style: context.textTheme.titleSmall),
              onTap: () {
                context.push(
                  '${context.currentPath}/payroll-details',
                  extra: PaySlipsDetailsArgs(
                    guardId: _payrollSubjectId(userData),
                    month: month.value,
                    year: selectedYear,
                  ),
                );
              },
            ),
            const Gap(Spacing.xSmall),
            const CommonDivider(paddingSize: Spacing.none),
          ],
        );
      }, childCount: months.length),
    );
  }

  void _showYearBottomSheet(BuildContext context) {
    final localization = context.localizations;
    final years = getAvailableYears(joinDate);

    showModalBottomSheet<dynamic>(
      context: context,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(16))),
      isScrollControlled: true,
      builder: (context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Gap(Spacing.medium),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(localization.selectYear, style: context.textTheme.titleMedium),
                  IconButton(
                    icon: Icon(Icons.close, color: context.colorScheme.onSurface),
                    onPressed: () => context.pop(),
                  ),
                ],
              ),
            ),
            const Gap(Spacing.small),
            ...years.map((year) {
              final isSelected = year == selectedYear;
              return InkWell(
                onTap: () {
                  setState(() {
                    selectedYear = year;
                  });
                  context.pop();
                },
                child: Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(vertical: Spacing.medium, horizontal: Spacing.large),
                  color: isSelected ? context.colorScheme.primary.applyOpacity(0.08) : Colors.transparent,
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          year.toString(),
                          style: context.textTheme.bodyLarge?.copyWith(
                            fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
                          ),
                        ),
                      ),
                      if (isSelected) Icon(Icons.check_circle, color: context.colorScheme.onPrimaryContainer),
                    ],
                  ),
                ),
              );
            }),
            const Gap(Spacing.large),
          ],
        ),
      ),
    );
  }

  DateTime? _resolveJoinDate(UserData? userData) {
    final guardJoinDate = userData?.guardDetails?.joinDate;
    if (guardJoinDate != null && guardJoinDate.trim().isNotEmpty) {
      return DateTime.tryParse(guardJoinDate);
    }
    return userData?.joinDate ?? userData?.createdAt;
  }

  String? _payrollSubjectId(UserData? userData) {
    final guardUserId = userData?.guardDetails?.user?.trim();
    if (guardUserId != null && guardUserId.isNotEmpty) return guardUserId;
    return userData?.id;
  }

  List<int> getAvailableYears(DateTime? joinDate) {
    if (joinDate == null) return [];
    final currentYear = DateTime.now().year;
    return [for (int y = currentYear; y >= joinDate.year; y--) y];
  }

  List<Month> getAvailableMonths(DateTime? joinDate, int year) {
    if (joinDate == null || year < joinDate.year || year > DateTime.now().year) return [];

    final now = DateTime.now();
    int startMonth = (year == joinDate.year) ? joinDate.month : 1;
    int endMonth = (year == now.year) ? now.month : 12;

    return Month.values.where((m) => m.value >= startMonth && m.value <= endMonth).toList().reversed.toList();
  }
}
