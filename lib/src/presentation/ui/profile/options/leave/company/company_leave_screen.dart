import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/presentation/components/components.dart';

class CompanyLeaveScreen extends StatefulWidget {
  const CompanyLeaveScreen({super.key});

  @override
  State<CompanyLeaveScreen> createState() => _CompanyLeaveScreenState();
}

class _CompanyLeaveScreenState extends State<CompanyLeaveScreen> {
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: const CustomAppBar(title: 'Leave List'),
      floatingActionButton: CommonFloatingButton(
        onPressed: () {
          context.push('${context.currentPath}/apply-leave');
        },
      ),
    );
  }
}
