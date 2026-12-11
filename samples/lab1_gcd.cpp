// ЛР №1 (C++): НСД за алгоритмом Евкліда та НСК. Очікується 100/100
#include <iostream>
using namespace std;

long long nsd(long long a, long long b) {
    while (b) {
        long long t = a % b;
        a = b;
        b = t;
    }
    return a;
}

int main() {
    long long a, b;
    cin >> a >> b;
    if (a <= 0 || b <= 0) {
        cout << "ERROR" << endl;
        return 0;
    }
    long long g = nsd(a, b);
    cout << g << " " << a / g * b << endl;
    return 0;
}
