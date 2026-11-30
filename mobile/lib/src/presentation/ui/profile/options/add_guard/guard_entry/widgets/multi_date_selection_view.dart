import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class MultiDateSelectionView extends StatefulWidget {
  final List<DateTime> initialSelectedDates;

  const MultiDateSelectionView({super.key, this.initialSelectedDates = const []});

  @override
  State<MultiDateSelectionView> createState() => _MultiDateSelectionViewState();
}

class _MultiDateSelectionViewState extends State<MultiDateSelectionView> {
  late List<DateTime> _selectedDates;
  final int _currentYear = DateTime.now().year;
  late int _viewingYear;

  @override
  void initState() {
    super.initState();
    _selectedDates = List.from(widget.initialSelectedDates);
    _viewingYear = _currentYear;
  }

  void _onDateToggled(DateTime date) {
    setState(() {
      final normalizedDate = DateTime(date.year, date.month, date.day);
      bool alreadySelected = _selectedDates.any(
        (d) => d.year == normalizedDate.year && d.month == normalizedDate.month && d.day == normalizedDate.day,
      );
      if (alreadySelected) {
        _selectedDates.removeWhere(
          (d) => d.year == normalizedDate.year && d.month == normalizedDate.month && d.day == normalizedDate.day,
        );
      } else {
        _selectedDates.add(normalizedDate);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    return Scaffold(
      appBar: CustomAppBar(title: localizations.selectWeekOff),
      body: CustomScrollView(
        slivers: [
          SliverSafeArea(
            bottom: false,
            minimum: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.small),
            sliver: SliverToBoxAdapter(
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  CommonIcon(
                    onTap: () => setState(() => _viewingYear--),
                    icon: SvgIcons.icnArrowLeft,
                    iconColor: context.colorScheme.onSurface,
                  ),
                  Text('$_viewingYear', style: context.textTheme.headlineLarge?.copyWith(fontWeight: FontWeight.bold)),
                  CommonIcon(
                    onTap: () => setState(() => _viewingYear++),
                    icon: SvgIcons.icnArrowRight,
                    iconColor: context.colorScheme.onSurface,
                  ),
                ],
              ),
            ),
          ),
          SliverPadding(
            padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.small),
            sliver: SliverGrid.builder(
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 2,
                crossAxisSpacing: Spacing.medium,
                mainAxisSpacing: Spacing.medium,
                childAspectRatio: 0.85,
              ),
              itemCount: 12,
              itemBuilder: (context, index) {
                return _MonthCalendar(
                  year: _viewingYear,
                  month: index + 1,
                  selectedDates: _selectedDates,
                  onDateToggled: _onDateToggled,
                );
              },
            ),
          ),
        ],
      ),
      bottomNavigationBar: BottomButtonView(
        child: ElevatedButton(
          style: ElevatedButtonPrimaryStyle(context),
          onPressed: _selectedDates.isEmpty
              ? null
              : () {
                  _selectedDates.sort((a, b) => a.compareTo(b));
                  Navigator.pop(context, _selectedDates);
                },
          child: Text(localizations.apply, style: TextStyle(color: context.colorScheme.onPrimary)),
        ),
      ),
    );
  }
}

class _MonthCalendar extends StatelessWidget {
  final int year;
  final int month;
  final List<DateTime> selectedDates;
  final void Function(DateTime) onDateToggled;

  const _MonthCalendar({
    required this.year,
    required this.month,
    required this.selectedDates,
    required this.onDateToggled,
  });

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;

    final firstDayOfMonth = DateTime(year, month, 1);
    final daysInMonth = DateTime(year, month + 1, 0).day;
    final firstWeekday = firstDayOfMonth.weekday; // 1 (Mon) - 7 (Sun)

    // In my calendar grid, Sun is index 0. weekday 7 is Sun.
    int startingIndex = firstWeekday % 7;

    String monthName = DateFormat('MMMM').format(firstDayOfMonth);

    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    DateTime currentDate = getTimezoneCurrentDate(timezone);

    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          monthName,
          style: context.textTheme.titleMedium?.copyWith(
            color: colorScheme.error.withValues(alpha: 0.6),
            fontWeight: FontWeight.bold,
          ),
        ),
        const Gap(Spacing.normal),
        _buildWeekdayHeader(context),
        const Gap(Spacing.small),
        Flexible(
          child: GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            padding: EdgeInsets.zero,
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 7,
              crossAxisSpacing: 2,
              mainAxisSpacing: 2,
            ),
            itemCount: startingIndex + daysInMonth,
            itemBuilder: (context, index) {
              if (index < startingIndex) {
                return const SizedBox();
              }
              final dayNumber = index - startingIndex + 1;
              final date = DateTime(year, month, dayNumber);
              bool isSelected = selectedDates.any(
                (d) => d.year == date.year && d.month == date.month && d.day == date.day,
              );

              bool isToday =
                  currentDate.year == date.year && currentDate.month == date.month && currentDate.day == date.day;

              return GestureDetector(
                onTap: () => onDateToggled(date),
                child: Container(
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: isSelected ? colorScheme.error : (isToday ? colorScheme.error.withValues(alpha: 0.3) : null),
                    shape: BoxShape.circle,
                  ),
                  child: Text(
                    '$dayNumber',
                    style: context.textTheme.labelSmall?.copyWith(
                      color: isSelected
                          ? colorScheme.onPrimary
                          : (isToday ? colorScheme.error : colorScheme.onTertiary),
                      fontSize: 10,
                    ),
                  ),
                ),
              );
            },
          ),
        ),
      ],
    );
  }

  Widget _buildWeekdayHeader(BuildContext context) {
    const weekdays = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: weekdays
          .map(
            (d) => Expanded(
              child: Center(
                child: Text(
                  d,
                  style: context.textTheme.labelSmall?.copyWith(
                    color: context.colorScheme.surfaceContainerHigh,
                    fontSize: 9,
                  ),
                ),
              ),
            ),
          )
          .toList(),
    );
  }
}
