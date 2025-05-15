import 'package:security_saas/src/presentation/resources/assets.dart';

enum DrawerOptionEnum {
  attendance('Attendance', SvgIcons.calendar),
  leave('Leave', SvgIcons.leave),
  visitor('Visitor Log', SvgIcons.visitor),
  sos('SOS', SvgIcons.sos),
  instruction('Instruction', SvgIcons.instruction),
  payroll('Payroll', SvgIcons.payroll),
  mark('Mark or Note', SvgIcons.mark),
  // penalties('Penalties', SvgIcons.penalties),
  shift('Shift', SvgIcons.shift),
  logOut('Logout', SvgIcons.icnLogOut);

  final String icon;
  final String title;

  const DrawerOptionEnum(this.title, this.icon);
}
